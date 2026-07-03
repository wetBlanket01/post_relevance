

class Api:
    def __init__(self):
        self.window = None

    def read_cookies(self):
        cookies = self.window.get_cookies()

        for c in cookies:
            print(c.output())

    def process_files(self, files):
        print('processing files')
        for f in files:
            print(f)
