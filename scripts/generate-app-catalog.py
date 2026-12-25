"""Write app-catalog.json, a plain list of the public apps, from public-apps.js.

`date` is when the app was ADDED, copied from the registry. Do not take it from git at build time:
the deploy checkout is shallow and last-commit dates change whenever a site-wide edit touches an app.
"""
import json, pathlib, datetime
root=pathlib.Path('.')
skip={'.git','.github','node_modules','vendor','dist','build','coverage','__pycache__','.next','legacy'}
def allowed(p):
    return not any(part in skip or part.startswith('.') for part in p.parts)
registry=json.loads((root/'public-apps.js').read_text(encoding='utf-8').split('window.PUBLIC_APPS = ',1)[1].strip().removesuffix(';'))
entries=[]
for app in registry:
    url=app['path']
    path=root/(url+'index.html' if url.endswith('/') else url)
    if not path.is_file() or not allowed(path):
        raise ValueError(f'Invalid public app: {url}')
    if not datetime.datetime.fromisoformat(app['added']).tzinfo:
        raise ValueError(f'"added" needs a time zone: {url}')
    entries.append({'path':url,'title':app['title'],'category':(path.parent.parent.name.title() or 'Apps') if url.endswith('/') else path.parent.name.title(),'date':app['added']})
entries.sort(key=lambda x:x['path'])
entries.sort(key=lambda x:datetime.datetime.fromisoformat(x['date']),reverse=True)
pathlib.Path('app-catalog.json').write_text(json.dumps({'apps':entries},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Listed',len(entries),'public apps')
