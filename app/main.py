import os
import webview

from app.gui.api import Api

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ASSETS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gui", "assets")
INDEX_HTML = os.path.join(ASSETS_DIR, "index.html")


def main():
    api = Api()

    main_window = webview.create_window(
        title='Posts Relevance',
        url=INDEX_HTML,
        js_api=api,
        width=1080,
        height=680,
        min_size=(860, 540)
    )

    webview.start(private_mode=True, debug=True)


if __name__ == '__main__':
    main()
