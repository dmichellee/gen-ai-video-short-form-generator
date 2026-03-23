import json
import uuid
from datetime import datetime, timezone
from db_utils.connection import get_db_connection
from db_utils.queries import (
    get_history, create_history, list_histories, delete_history, update_history_stage,
    get_highlight, list_highlights, update_highlight,
    list_galleries, delete_gallery, put_gallery,
)


def lambda_handler(event, context):
    """Routes CRUD operations for History, Highlight, and Gallery."""
    conn = get_db_connection()
    try:
        args = event.get('arguments', {})
        field_name = event.get('fieldName', '')

        # Use the identity context for owner filtering
        identity = event.get('identity', {})
        owner = identity.get('sub', identity.get('username', ''))

        result = route(field_name, args, owner, conn)
        return serialize_result(result)
    finally:
        conn.close()


def route(field_name, args, owner, conn):
    # History operations
    if field_name == 'listHistories':
        return list_histories(conn, owner)
    elif field_name == 'getHistory':
        return get_history(conn, args['id'])
    elif field_name == 'createHistory':
        data = {
            'video_name': args['videoName'],
            'model_id': args['modelID'],
            'shortified': False,
            'stage': 0,
            'number_of_videos': args.get('numberOfVideos', 1),
            'theme': args.get('theme', 'general'),
            'video_length': args.get('videoLength', 60),
            'owner': owner,
        }
        return create_history(conn, data)
    elif field_name == 'updateHistoryStage':
        update_history_stage(conn, args['id'], args['stage'])
        return get_history(conn, args['id'])
    elif field_name == 'deleteHistory':
        return delete_history(conn, args['id'])

    # Highlight operations
    elif field_name == 'listHighlights':
        return list_highlights(conn, args['VideoName'])
    elif field_name == 'getHighlight':
        return get_highlight(conn, args['VideoName'], args['Index'])
    elif field_name == 'updateHighlight':
        update_highlight(conn, args['VideoName'], args['Index'], {'question': args['Question']})
        return get_highlight(conn, args['VideoName'], args['Index'])

    # Gallery operations
    elif field_name == 'listGalleries':
        limit = args.get('limit', 3)
        offset = args.get('offset', 0)
        items = list_galleries(conn, args.get('type', 'gallery'), limit + 1, offset)
        has_more = len(items) > limit
        if has_more:
            items = items[:limit]
        return {'items': items, 'hasMore': has_more}
    elif field_name == 'deleteGallery':
        return delete_gallery(conn, args['id'])

    return None


def serialize_result(result):
    """Convert PostgreSQL result types for JSON/AppSync compatibility."""
    if result is None:
        return None
    if isinstance(result, list):
        return [serialize_row(r) for r in result]
    if isinstance(result, dict):
        if 'items' in result and 'hasMore' in result:
            return {
                'items': [serialize_row(r) for r in result['items']],
                'hasMore': result['hasMore'],
            }
        return serialize_row(result)
    return result


def serialize_row(row):
    """Convert a single database row dict to JSON-serializable form.

    Also maps snake_case DB column names to the camelCase field names
    expected by the AppSync schema.
    """
    if row is None:
        return None

    # Map DB snake_case columns to AppSync camelCase fields
    key_map = {
        'video_name': 'videoName',
        'model_id': 'modelID',
        'number_of_videos': 'numberOfVideos',
        'video_length': 'videoLength',
        'created_at': 'createdAt',
        'updated_at': 'updatedAt',
        'history_id': 'historyId',
        'highlight_id': 'highlightId',
        'has_more': 'hasMore',
    }

    result = {}
    for k, v in row.items():
        mapped_key = key_map.get(k, k)
        if isinstance(v, datetime):
            result[mapped_key] = v.isoformat()
        elif isinstance(v, uuid.UUID):
            result[mapped_key] = str(v)
        elif hasattr(v, 'isoformat'):
            result[mapped_key] = v.isoformat()
        else:
            result[mapped_key] = v
    return result
