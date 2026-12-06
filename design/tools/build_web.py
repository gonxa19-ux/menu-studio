"""Export the design component (Main.dc.html) to a standalone offline web app.
Usage: python3 -I build_web.py <Main.dc.html> <dishes_svg_dir> <tools_dir> <out_dir>"""
import json, os, re, shutil, sys

src, dishes, tools, out = sys.argv[1:5]
s = open(src, encoding='utf-8').read()

helmet = s[s.index('<helmet>') + len('<helmet>'):s.index('</helmet>')]
root = s[s.index('</helmet>') + len('</helmet>'):s.index('</x-dc>')]
m = re.search(r"<script type=\"text/x-dc\" data-dc-script data-props='(.*?)'>(.*?)</script>", s, re.S)
props_json, code = m.group(1), m.group(2)
props_json = props_json.replace('&amp;', '&').replace('&#39;', "'")
defaults = {k: v.get('default') for k, v in json.loads(props_json).items() if not k.startswith('$') and isinstance(v, dict)}

# sc-for / sc-if -> <template data-sc> (allowed everywhere, even inside <select>)
root = re.sub(r'<sc-for\b', '<template data-sc="for"', root)
root = re.sub(r'<sc-if\b', '<template data-sc="if"', root)
root = root.replace('</sc-for>', '</template>').replace('</sc-if>', '</template>')

# images: /_blob/<id> -> img/<name>.svg
os.makedirs(os.path.join(out, 'img'), exist_ok=True)
blob_names = dict((b, n) for n, b in re.findall(r"(\w+): '/_blob/([0-9a-f]{32})'", code))
for b, n in blob_names.items():
    shutil.copyfile(os.path.join(dishes, n + '.svg'), os.path.join(out, 'img', n + '.svg'))
    code = code.replace('/_blob/' + b, 'img/' + n + '.svg')
    root = root.replace('/_blob/' + b, 'img/' + n + '.svg')
assert '/_blob/' not in code and '/_blob/' not in root, 'unmapped blob url'

# uploaded photos are shrunk before being stored on the tablet
old = "r.onload = () => { this.setState({ [errKey]: '' }); done(r.result); };"
assert code.count(old) == 1
code = code.replace(old, "r.onload = () => { this.setState({ [errKey]: '' }); (window.CartaShrink ? window.CartaShrink(r.result, file.type) : Promise.resolve(r.result)).then(done); };")
code = code.replace('class Component extends DCLogic', 'window.Component = class Component extends DCLogic', 1)

runtime = open(os.path.join(tools, 'runtime.js'), encoding='utf-8').read()
shell = open(os.path.join(tools, 'shell.js'), encoding='utf-8').read()

html = '''<!doctype html>
<html lang="pt">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">
<meta name="theme-color" content="#15130F">
<title>Carta digital</title>
<style>
html, body { margin: 0; height: 100%; background: #000; overflow: hidden; -webkit-user-select: none; user-select: none; -webkit-tap-highlight-color: transparent; }
input, textarea, select { -webkit-user-select: text; user-select: text; }
#stage { position: absolute; left: 0; top: 0; width: 1280px; height: 800px; transform-origin: 0 0; overflow: hidden; }
</style>
''' + helmet.strip() + '''
<script>''' + runtime + '''</script>
<script>''' + shell + '''</script>
<script>''' + code + '''</script>
<script type="application/json" id="carta-props">''' + json.dumps(defaults, ensure_ascii=False) + '''</script>
</head>
<body>
<div id="stage"></div>
<template id="carta-template">''' + root + '''</template>
</body>
</html>
'''
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(html)
print('ok', len(html), 'bytes,', len(blob_names), 'images, props', defaults)
