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

# the root follows the stage size (set by shell.js to match the tablet's screen shape)
assert root.count('<div style="width: 1280px; height: 800px; box-sizing: border-box;') == 1
root = root.replace('<div style="width: 1280px; height: 800px; box-sizing: border-box;', '<div style="width: 100%; height: 100%; box-sizing: border-box;', 1)

# 'inset: 0' needs Chrome 87; spell out the four sides
root = re.sub(r'\binset:\s*0(?=[;"])', 'top: 0; right: 0; bottom: 0; left: 0', root)
code = re.sub(r'\binset:\s*0(?=[;\'"])', 'top: 0; right: 0; bottom: 0; left: 0', code)
assert not re.search(r'inset:\s', root + code)

# images: /_blob/<id> -> img/<name>.svg
os.makedirs(os.path.join(out, 'img'), exist_ok=True)
blob_names = dict((b, n) for n, b in re.findall(r"(\w+): '/_blob/([0-9a-f]{32})'", code))
for b, n in blob_names.items():
    ext = '.jpg' if os.path.exists(os.path.join(dishes, n + '.jpg')) else '.svg'
    shutil.copyfile(os.path.join(dishes, n + ext), os.path.join(out, 'img', n + ext))
    code = code.replace('/_blob/' + b, 'img/' + n + ext)
    root = root.replace('/_blob/' + b, 'img/' + n + ext)
assert '/_blob/' not in code and '/_blob/' not in root, 'unmapped blob url'

# uploaded photos are shrunk before being stored on the tablet
old = "r.onload = () => { this.setState({ [errKey]: '' }); done(r.result); };"
assert code.count(old) == 1
code = code.replace(old, "r.onload = () => { this.setState({ [errKey]: '' }); (window.CartaShrink ? window.CartaShrink(r.result, file.type) : Promise.resolve(r.result)).then(done); };")
code = code.replace('class Component extends DCLogic', 'window.Component = class Component extends DCLogic', 1)

import subprocess, tempfile
tsc = os.environ.get('TSC', '/opt/native-tsc/node_modules/.bin/tsc')
with tempfile.TemporaryDirectory() as td:
    src_js = os.path.join(td, 'component.js')
    open(src_js, 'w', encoding='utf-8').write(code)
    subprocess.run([tsc, '--allowJs', '--target', 'es2015', '--lib', 'es2020,dom', '--outDir', os.path.join(td, 'out'), '--skipLibCheck', '--noEmitOnError', 'false', '--checkJs', 'false', src_js], check=False, capture_output=True)
    out_js = os.path.join(td, 'out', 'component.js')
    assert os.path.exists(out_js), 'tsc failed'
    code = open(out_js, encoding='utf-8').read()
assert '??' not in code, 'nullish operator left'

# fonts bundled so the app looks the same offline
fonts_src = os.path.join(tools, '..', 'fonts')
if os.path.isdir(fonts_src):
    shutil.copytree(fonts_src, os.path.join(out, 'fonts'), dirs_exist_ok=True)
FONT_CSS = '''@font-face { font-family: 'Fraunces'; src: url(fonts/fraunces-latin-600-normal.woff2) format('woff2'); font-weight: 400 700; font-style: normal; font-display: swap; }
@font-face { font-family: 'Inter'; src: url(fonts/Inter-Regular.woff) format('woff'); font-weight: 400; font-display: swap; }
@font-face { font-family: 'Inter'; src: url(fonts/Inter-Medium.woff) format('woff'); font-weight: 500; font-display: swap; }
@font-face { font-family: 'Inter'; src: url(fonts/Inter-SemiBold.woff) format('woff'); font-weight: 600 700; font-display: swap; }
@font-face { font-family: 'DM Sans'; src: url(fonts/DMSans.woff) format('woff'); font-weight: 100 900; font-display: swap; }'''

# Google Fonts (Playfair, Space Grotesk) only as a bonus: loaded without ever blocking the menu
helmet = re.sub(r'<link rel="preconnect"[^>]*>\s*', '', helmet)
# no internet request at start-up: every font the menu needs is bundled (Playfair / Space Grotesk fall back to Georgia / Inter)
helmet = re.sub(r'<link href="https://fonts\.googleapis\.com/[^"]+" rel="stylesheet">\s*', '', helmet)
assert 'googleapis' not in helmet
# images: decode off the main thread, load only when needed
root = root.replace('<img src=', '<img decoding="async" src=')

compat = open(os.path.join(tools, 'compat.js'), encoding='utf-8').read()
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
#stage { position: absolute; left: 0; top: 0; width: 1280px; height: 800px; -webkit-transform-origin: 0 0; transform-origin: 0 0; overflow: hidden; }
''' + FONT_CSS + '''
</style>
''' + helmet.strip() + '''
<script>''' + compat + '''</script>
<script>''' + runtime + '''</script>
<script>''' + shell + '''</script>
<script>''' + code + '''</script>
<script type="application/json" id="carta-props">''' + json.dumps(defaults, ensure_ascii=False) + '''</script>
</head>
<body>
<div id="stage"><div style="position:absolute;top:0;right:0;bottom:0;left:0;display:flex;align-items:center;justify-content:center;background:#15130F;color:#B3AA9B;font:16px sans-serif">A carregar a carta…</div></div>
<template id="carta-template">''' + root + '''</template>
</body>
</html>
'''
open(os.path.join(out, 'index.html'), 'w', encoding='utf-8').write(html)
print('ok', len(html), 'bytes,', len(blob_names), 'images, props', defaults)
