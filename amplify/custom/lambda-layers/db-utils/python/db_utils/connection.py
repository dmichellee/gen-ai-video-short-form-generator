"""Database connection utilities for Aurora PostgreSQL.

Reads credentials from AWS Secrets Manager and provides a cached
psycopg2 connection for Lambda function reuse across invocations.
"""

import json
import os

import boto3
import psycopg2

# Module-level cache for the parsed secret so repeated Lambda
# invocations within the same execution environment skip the
# Secrets Manager call.
_cached_secret = None


def _get_secret():
    """Fetch and cache the database secret from Secrets Manager."""
    global _cached_secret
    if _cached_secret is not None:
        return _cached_secret

    secret_arn = os.environ["DB_SECRET_ARN"]
    client = boto3.client("secretsmanager")
    response = client.get_secret_value(SecretId=secret_arn)
    _cached_secret = json.loads(response["SecretString"])
    return _cached_secret


def get_db_params():
    """Return a dict of connection parameters from the cached secret.

    Returns:
        dict with keys: host, port, dbname, user, password.
    """
    secret = _get_secret()
    return {
        "host": secret["host"],
        "port": secret.get("port", 5432),
        "dbname": secret["dbname"],
        "user": secret["username"],
        "password": secret["password"],
    }


def get_db_connection():
    """Create and return a new psycopg2 connection with autocommit enabled.

    Returns:
        psycopg2 connection object.
    """
    params = get_db_params()
    conn = psycopg2.connect(**params)
    conn.autocommit = True
    return conn
