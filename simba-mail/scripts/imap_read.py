#!/usr/bin/env python3
"""Search and read SIMBA's INBOX without changing its flags."""

import email
import email.policy
import imaplib
import re
import sys
from pathlib import Path


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in ("search", "read"):
        raise SystemExit("usage: imap_read.py search SUBJECT | read UID")
    mode, value = sys.argv[1:]
    if mode == "read" and not re.fullmatch(r"[0-9]+", value):
        raise SystemExit("UID must be numeric")
    password = Path("/run/secrets/mail-simba-password").read_text().strip()
    with imaplib.IMAP4_SSL("mail.gnez.do", 993, timeout=15) as conn:
        conn.login("simba@gnez.do", password)
        conn.select("INBOX", readonly=True)
        if mode == "search":
            if not value.isascii() or any(c in value for c in '\\"\r\n'):
                raise SystemExit("subject search accepts plain ASCII")
            status, data = conn.uid("search", None, "SUBJECT", f'"{value}"')
            if status != "OK":
                raise SystemExit("search failed")
            for uid in data[0].split()[-20:]:
                status, result = conn.uid("fetch", uid, "(BODY.PEEK[HEADER.FIELDS (FROM SUBJECT DATE)])")
                if status != "OK" or not isinstance(result[0], tuple):
                    raise SystemExit("header fetch failed")
                message = email.message_from_bytes(result[0][1], policy=email.policy.default)
                print(f"UID {uid.decode()} | {message.get('Date', '')} | {message.get('From', '')} | {message.get('Subject', '')}")
        else:
            status, result = conn.uid("fetch", value, "(BODY.PEEK[])")
            if status != "OK" or not isinstance(result[0], tuple):
                raise SystemExit("message fetch failed")
            message = email.message_from_bytes(result[0][1], policy=email.policy.default)
            print(f"From: {message.get('From', '')}\nSubject: {message.get('Subject', '')}\nDate: {message.get('Date', '')}\n")
            body = message.get_body(preferencelist=("plain", "html"))
            if body is not None:
                print(body.get_content())


if __name__ == "__main__":
    main()
