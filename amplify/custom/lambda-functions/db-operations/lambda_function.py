import json
from db_utils.connection import get_db_connection
from db_utils.queries import update_history_stage, get_history


def lambda_handler(event, context):
    operation = event['operation']
    conn = get_db_connection()
    try:
        if operation == 'update_stage':
            update_history_stage(conn, event['historyId'], event['stage'])
            return {'statusCode': 200}
        elif operation == 'get_history':
            result = get_history(conn, event['historyId'])
            if result:
                # Convert UUID and other types to strings for JSON serialization
                serializable = {}
                for k, v in result.items():
                    serializable[k] = str(v) if not isinstance(v, (str, int, float, bool, type(None))) else v
                return serializable
            return None
    finally:
        conn.close()
