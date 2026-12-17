FROM postgres:17-bookworm

RUN apt-get update \
    && apt-get install -y --no-install-recommends git make gcc postgresql-server-dev-17 \
    && git clone --depth 1 --branch v1.3.3 https://github.com/theory/pgtap.git /tmp/pgtap \
    && cd /tmp/pgtap \
    && make \
    && make install \
    && rm -rf /tmp/pgtap \
    && apt-get purge -y --auto-remove git make gcc postgresql-server-dev-17 \
    && rm -rf /var/lib/apt/lists/*
