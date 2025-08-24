from fastapi import Request

# Simple dependency to access the Mongo database placed on request.state by middleware

def get_db(request: Request):
    return request.state.db