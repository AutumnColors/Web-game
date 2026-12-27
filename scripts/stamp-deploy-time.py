"""Write the deployment time under the home page title. Vercel runs this on every build (see vercel.json).

It changes only the deployed copy of index.html. Do not run it before a commit: in the repository the line stays empty and hidden.
"""
import datetime, pathlib, sys
MARK='<time class="sub" id="deployed" hidden></time>'
VIETNAM=datetime.timezone(datetime.timedelta(hours=7))   # the same clock as the app list
def stamp(html,now):
    if html.count(MARK)!=1:
        raise ValueError('index.html needs exactly one '+MARK)
    t=now.astimezone(VIETNAM)
    return html.replace(MARK,f'<time class="sub" id="deployed" datetime="{t.isoformat(timespec="seconds")}">Updated {t.day} {t:%b %Y, %H:%M}</time>')
if __name__=='__main__':
    page=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'index.html')
    page.write_text(stamp(page.read_text(encoding='utf-8'),datetime.datetime.now(datetime.timezone.utc)),encoding='utf-8')
    print('Stamped the deployment time')
