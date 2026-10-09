FROM postgres:17-bookworm

RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 python3-psycopg2 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /opt/proracuni-backup
COPY scripts/backup.py ./backup.py
ENTRYPOINT ["python3", "/opt/proracuni-backup/backup.py"]
CMD ["daemon"]
