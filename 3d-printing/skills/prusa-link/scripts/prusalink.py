#!/usr/bin/env python3
"""Read MK4S PrusaLink without exposing the Vaultwarden login."""
import ipaddress
import json
import pathlib
import re
import secrets
import socket
import subprocess
import sys
import urllib.error
import urllib.request

ITEM = '0244901c-59a8-49cb-b1c3-37e5198a3a87'
RESERVATIONS = pathlib.Path('/home/david/homelab/ansible/home-ap/group_vars/all/reservations.yml')
ENDPOINTS = {'status': '/api/v1/status', 'version': '/api/version'}


def consume(socket_name, operation):
    out = {'ok': False, 'error': 'request_failed'}
    try:
        item = json.load(sys.stdin)
        login = item['login']
        matches = re.findall(r'^\s*-\s*\{name:\s*prusa-mk4,\s*mac:\s*[^,]+,\s*ip:\s*([^}\s]+)\}', RESERVATIONS.read_text(), re.M)
        if len(matches) != 1:
            raise ValueError('printer reservation missing or ambiguous')
        address = str(ipaddress.IPv4Address(matches[0]))
        base = 'http://' + address
        passwords = urllib.request.HTTPPasswordMgrWithDefaultRealm()
        passwords.add_password(None, base, login['username'], login['password'])
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), urllib.request.HTTPDigestAuthHandler(passwords))
        with opener.open(base + ENDPOINTS[operation], timeout=15) as response:
            data = json.load(response)
        out = {'ok': True, 'printer_ip': address, 'operation': operation, 'data': data}
    except urllib.error.HTTPError as error:
        out = {'ok': False, 'error': 'http_error', 'status': error.code}
    except Exception as error:
        out = {'ok': False, 'error': type(error).__name__}
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as conn:
        conn.connect('\0' + socket_name)
        conn.sendall(json.dumps(out).encode())
    return 0 if out['ok'] else 1


def main():
    if len(sys.argv) == 4 and sys.argv[1] == '--consumer':
        return consume(sys.argv[2], sys.argv[3])
    if len(sys.argv) != 2 or sys.argv[1] not in ENDPOINTS:
        print('Usage: prusalink.py status|version', file=sys.stderr)
        return 2
    name = 'simba-prusalink-' + secrets.token_hex(16)
    with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as server:
        server.bind('\0' + name)
        server.listen(1)
        server.settimeout(45)
        cmd = ['simba-vault', 'use', ITEM, '--', sys.executable, str(pathlib.Path(__file__).resolve()), '--consumer', name, sys.argv[1]]
        proc = subprocess.Popen(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            conn, _ = server.accept()
            with conn:
                chunks = []
                while True:
                    chunk = conn.recv(65536)
                    if not chunk:
                        break
                    chunks.append(chunk)
            result = json.loads(b''.join(chunks))
            code = proc.wait(timeout=10)
        except (TimeoutError, subprocess.TimeoutExpired, ValueError):
            proc.terminate()
            print('PrusaLink request failed or Vaultwarden was unavailable', file=sys.stderr)
            return 1
    print(json.dumps(result, indent=2))
    return 0 if code == 0 and result.get('ok') else 1


if __name__ == '__main__':
    sys.exit(main())
