#!/bin/bash
# Started by supervisor (/etc/supervisor/conf.d/textphoto-worker.conf).
# Deliberately does NOT source /etc/environment or /vps-worker/.env —
# the worker reads its own /vps-worker/textphoto.env in Python.
# nice -n 10: CPU yields to mictoo-worker / stems-worker.
cd /vps-worker || exit 1
exec nice -n 10 /vps-worker/venv-textphoto/bin/python -u /vps-worker/textphoto_worker.py
