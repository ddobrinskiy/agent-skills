#!/usr/bin/env python3
"""Heat only the MK4S print bed for filament drying: no homing, no motion.

Generates a G-code program (M140/M190 + timed dwell + M86 safety timer) for the
saved default dry position, saves it under
~/.local/state/3d-printing/bed-heat-<timestamp>/, and sends it to the printer
through PancakeSlicer's printer-connection file endpoint (start=true).

The default dry position lives in dry_position.json next to this script and is
captured from the printer's current XYZ with `--use-current`. A run proceeds
only when the printer stands at that position, so heating happens where the
operator parked the head and nothing moves.
"""
import argparse
import datetime
import hashlib
import json
import pathlib
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

STATE_ROOT = pathlib.Path.home() / '.local/state/3d-printing'
PANCAKE = 'https://slicer.gnez.do'
PRUSALINK = pathlib.Path(__file__).resolve().parents[2] / 'prusa-link/scripts/prusalink.py'
DEFAULT_POSITION_FILE = pathlib.Path(__file__).resolve().with_name('dry_position.json')
DEFAULT_TEMP = 65          # PETG drying in a cardboard box on the bed
DEFAULT_HOURS = 8.0
DEFAULT_MATERIAL = 'PETG'
CHUNK_SECONDS = 600        # 10-minute dwell slices
SAFETY_MARGIN = 900        # M86 expires 15 min after the planned end
POSITION_TOLERANCE = 0.5   # mm


def die(message, code=1):
    print('ERROR: ' + message, file=sys.stderr)
    sys.exit(code)


def printer_status():
    import subprocess
    proc = subprocess.run([sys.executable, str(PRUSALINK), 'status'],
                          capture_output=True, text=True, timeout=60)
    try:
        payload = json.loads(proc.stdout)
    except Exception:
        die('PrusaLink status failed: %s' % (proc.stderr.strip() or proc.stdout.strip() or 'no output'))
    if not payload.get('ok'):
        die('PrusaLink status error: %r' % payload.get('error'))
    return payload['data']['printer']


def fmt_label(seconds):
    minutes = max(0, int(round(seconds / 60)))
    hours, minutes = divmod(minutes, 60)
    if hours and minutes:
        return '%dh%02dm' % (hours, minutes)
    if hours:
        return '%dh' % hours
    return '%dm' % minutes


def current_position(printer):
    position = {}
    for axis, key in (('X', 'axis_x'), ('Y', 'axis_y'), ('Z', 'axis_z')):
        value = printer.get(key)
        position[axis] = None if value is None else round(float(value), 1)
    return position


def load_default_position():
    if not DEFAULT_POSITION_FILE.exists():
        return None, None
    try:
        data = json.loads(DEFAULT_POSITION_FILE.read_text())
        raw = data['position']
        position = {axis: round(float(raw[axis]), 1) for axis in ('X', 'Y', 'Z')}
        return position, data.get('captured')
    except Exception as error:
        die('bad dry position file %s: %s' % (DEFAULT_POSITION_FILE, error))


def save_default_position(position, source):
    data = {
        'position': position,
        'captured': datetime.datetime.now().astimezone().isoformat(timespec='seconds'),
        'source': source,
    }
    DEFAULT_POSITION_FILE.write_text(json.dumps(data, indent=2) + '\n')
    return data


def position_matches(left, right):
    return all(abs(float(left[axis]) - float(right[axis])) <= POSITION_TOLERANCE
               for axis in ('X', 'Y', 'Z'))


def generate_gcode(material, temp, hours, position, captured, state):
    total = int(round(hours * 3600))
    chunks = []
    remaining = total
    while remaining > 0:
        dwell = min(CHUNK_SECONDS, remaining)
        remaining -= dwell
        chunks.append((dwell, remaining))
    lines = [
        '; Dry %s filament on the MK4S bed only - no homing, no motion.' % material,
        '; Bed target %d C, timer %.2f h (%d s).' % (temp, hours, total),
        '; Generated %s by skills/bed-heat (SIMBA), printer state %s.'
        % (datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), state),
        '; Dry position (default): X%s Y%s Z%s (saved %s); the head is already here.'
        % (position['X'], position['Y'], position['Z'], captured),
        'M862.6 P"Input shaper" ; FW feature check, keeps the MK4S from prompting about input shaping',
        'M86 S%d ; keep the safety timer past the end of the run' % (total + SAFETY_MARGIN),
        'M140 S%d ; set bed target' % temp,
        'M190 S%d ; wait for the bed' % temp,
    ]
    for dwell, remaining in chunks:
        lines.append('M117 Dry %s %dC %s left' % (material, temp, fmt_label(remaining)))
        lines.append('G4 S%d' % dwell)
        lines.append('M140 S%d' % temp)
    lines += [
        'M140 S0 ; bed off - file ends here, the printer finishes and cools on its own',
        'M117 Filament dry done',
    ]
    return '\n'.join(lines) + '\n'


def send_gcode(printer_id, filename, body):
    url = ('%s/api/v1/printer-connections/%s/files?name=%s&start=true'
           % (PANCAKE, urllib.parse.quote(printer_id, safe=':'), urllib.parse.quote(filename)))
    request = urllib.request.Request(url, data=body, method='POST',
                                     headers={'Content-Type': 'application/octet-stream'})
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    with opener.open(request, timeout=60) as response:
        return json.load(response)


def verify_start(initial_position, attempts=12, delay=5):
    last = {}
    for _ in range(attempts):
        time.sleep(delay)
        try:
            printer = printer_status()
        except SystemExit:
            continue
        state = str(printer.get('state', '')).upper()
        target_bed = float(printer.get('target_bed') or 0)
        last = {'state': state, 'target_bed': target_bed, 'temp_bed': printer.get('temp_bed')}
        if state != 'IDLE' and target_bed > 0:
            moved = []
            for axis, key in (('X', 'axis_x'), ('Y', 'axis_y'), ('Z', 'axis_z')):
                value = printer.get(key)
                before = initial_position.get(axis)
                if value is not None and before is not None and abs(float(value) - before) > 0.5:
                    moved.append(axis)
            return {
                'ok': True,
                'state': state,
                'target_bed': target_bed,
                'temp_bed': printer.get('temp_bed'),
                'target_nozzle': printer.get('target_nozzle'),
                'position': current_position(printer),
                'axes_moved': moved,
            }
    return {'ok': False, **last}


def main():
    parser = argparse.ArgumentParser(
        description='Heat only the MK4S bed (no homing, no motion) to dry filament.')
    parser.add_argument('--hours', type=float, default=DEFAULT_HOURS,
                        help='timer length in hours (default %.1f)' % DEFAULT_HOURS)
    parser.add_argument('--temp', type=int, default=DEFAULT_TEMP,
                        help='bed temperature in C (default %d, PETG)' % DEFAULT_TEMP)
    parser.add_argument('--material', default=DEFAULT_MATERIAL,
                        help='filament name shown on the screen (default %s)' % DEFAULT_MATERIAL)
    parser.add_argument('--printer', default='profile:mk4s-first',
                        help='PancakeSlicer printer connection id (default profile:mk4s-first)')
    parser.add_argument('--use-current', action='store_true',
                        help='save the printer\'s current XYZ as the new default dry position, then run')
    parser.add_argument('--show-default', action='store_true',
                        help='print the saved default dry position and exit')
    parser.add_argument('--gcode-only', action='store_true',
                        help='write the G-code locally and do not send it to the printer')
    args = parser.parse_args()

    if args.show_default:
        position, captured = load_default_position()
        if position is None:
            die('no saved dry position at %s' % DEFAULT_POSITION_FILE)
        print(json.dumps({'default_dry_position': position, 'captured': captured,
                          'file': str(DEFAULT_POSITION_FILE)}, indent=2))
        return 0

    if not (0 < args.hours <= 24):
        die('--hours must be between 0 and 24')
    if not (30 <= args.temp <= 100):
        die('--temp must be between 30 and 100 C')

    printer = printer_status()
    state = str(printer.get('state', '')).upper()
    if state not in ('IDLE', 'FINISHED', 'STOPPED'):
        die('printer is %s, not IDLE/FINISHED/STOPPED; refusing to start a bed-heat job' % state)
    live_position = current_position(printer)
    if any(value is None for value in live_position.values()):
        die('printer did not report its current XYZ position')

    if args.use_current:
        saved = save_default_position(live_position, source='printer status, state %s' % state)
        default_position, captured = saved['position'], saved['captured']
        print('Saved default dry position: %s' % json.dumps(default_position))
    else:
        default_position, captured = load_default_position()
        if default_position is None:
            die('no saved default dry position (%s); run with --use-current to capture the printer\'s current XYZ'
                % DEFAULT_POSITION_FILE)
        if not position_matches(live_position, default_position):
            die('printer is at X%s Y%s Z%s, default dry position is X%s Y%s Z%s; '
                'move the head there, or run with --use-current to make the current position the new default'
                % (live_position['X'], live_position['Y'], live_position['Z'],
                   default_position['X'], default_position['Y'], default_position['Z']))

    material = args.material.strip().upper() or DEFAULT_MATERIAL
    hours_text = ('%.2f' % args.hours).rstrip('0').rstrip('.')
    stamp = datetime.datetime.now().strftime('%Y%m%d-%H%M%S')
    filename = 'Dry-%s-%dC-%sh-%s.gcode' % (material, args.temp, hours_text, stamp[9:13])
    body = generate_gcode(material, args.temp, args.hours, default_position, captured, state).encode()

    run_dir = STATE_ROOT / ('bed-heat-%s' % stamp)
    run_dir.mkdir(parents=True, exist_ok=False)
    gcode_path = run_dir / filename
    gcode_path.write_bytes(body)
    plan = {
        'material': material,
        'temp_c': args.temp,
        'hours': args.hours,
        'timer_seconds': int(round(args.hours * 3600)),
        'printer': args.printer,
        'filename': filename,
        'sha256': hashlib.sha256(body).hexdigest(),
        'dry_position_default': default_position,
        'dry_position_captured': captured,
        'position_at_start': live_position,
        'printer_state_at_start': state,
        'chunk_seconds': CHUNK_SECONDS,
        'created': datetime.datetime.now(datetime.timezone.utc).isoformat(),
    }
    (run_dir / 'plan.json').write_text(json.dumps(plan, indent=2) + '\n')
    print(json.dumps({'run_dir': str(run_dir), 'gcode': str(gcode_path), **plan}, indent=2))
    if args.gcode_only:
        return 0

    try:
        transfer = send_gcode(args.printer, filename, body)
    except urllib.error.HTTPError as error:
        detail = error.read().decode(errors='replace')[:400]
        die('send failed HTTP %s: %s' % (error.code, detail))
    except Exception as error:
        die('send failed (response lost, reconcile before retrying): %s' % error)
    (run_dir / 'transfer.json').write_text(json.dumps(transfer, indent=2) + '\n')
    print('TRANSFER ' + json.dumps(transfer))

    result = verify_start(live_position)
    (run_dir / 'verify.json').write_text(json.dumps(result, indent=2) + '\n')
    if not result.get('ok'):
        die('printer did not start heating; check the printer screen (run dir %s)' % run_dir)
    print('VERIFY ' + json.dumps(result))
    if result.get('axes_moved'):
        print('WARNING: axes moved: %s' % ', '.join(result['axes_moved']), file=sys.stderr)
    return 0


if __name__ == '__main__':
    sys.exit(main())
