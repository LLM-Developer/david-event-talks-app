import os
import re
import time
import requests
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
CACHE_TTL = 600  # 10 minutes in seconds

# Simple in-memory cache
feed_cache = {
    "data": None,
    "last_fetched": 0
}

def parse_feed_content(content_html):
    """Splits entry content by <h3> tags and returns a list of items."""
    items = []
    if not content_html:
        return items
    
    parts = re.split(r'<h3>(.*?)</h3>', content_html)
    intro = parts[0].strip()
    if intro and not intro.isspace():
        items.append({
            "category": "General",
            "html": intro
        })
        
    for i in range(1, len(parts), 2):
        category = parts[i].strip()
        html_content = parts[i+1].strip() if i+1 < len(parts) else ""
        items.append({
            "category": category,
            "html": html_content
        })
    return items

def fetch_and_parse_feed(force=False):
    now = time.time()
    if not force and feed_cache["data"] and (now - feed_cache["last_fetched"] < CACHE_TTL):
        return feed_cache["data"]
    
    try:
        response = requests.get(FEED_URL, timeout=10)
        response.raise_for_status()
        xml_data = response.content
        
        root = ET.fromstring(xml_data)
        ns = {'ns': 'http://www.w3.org/2005/Atom'}
        entries = root.findall('ns:entry', ns)
        
        parsed_entries = []
        for entry in entries:
            title = entry.find('ns:title', ns)
            updated = entry.find('ns:updated', ns)
            content = entry.find('ns:content', ns)
            link = entry.find('ns:link', ns)
            
            title_text = title.text.strip() if title is not None else "Unknown Date"
            updated_text = updated.text.strip() if updated is not None else ""
            link_href = link.attrib.get('href', '').strip() if link is not None else ""
            content_html = content.text.strip() if content is not None and content.text else ""
            
            items = parse_feed_content(content_html)
            
            parsed_entries.append({
                "date": title_text,
                "raw_date": updated_text,
                "link": link_href,
                "items": items
            })
            
        feed_cache["data"] = parsed_entries
        feed_cache["last_fetched"] = now
        return parsed_entries
    except Exception as e:
        print(f"Error fetching or parsing feed: {e}")
        # Return stale cache if available, else empty list
        if feed_cache["data"]:
            return feed_cache["data"]
        raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    try:
        notes = fetch_and_parse_feed()
        return jsonify({
            "status": "success",
            "last_fetched": feed_cache["last_fetched"],
            "notes": notes
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

@app.route('/api/refresh')
def refresh_notes():
    try:
        notes = fetch_and_parse_feed(force=True)
        return jsonify({
            "status": "success",
            "last_fetched": feed_cache["last_fetched"],
            "notes": notes
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    # Use environment port or default to 5000
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=True)
