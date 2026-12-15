#!/usr/bin/env python3
"""Build YouTube Playables versions of the Pocket Arcade games.
Reads the browser versions from the pocket-arcade clone and writes
playables/<game>/index.html plus playables/zips/<game>.zip."""
import os, re, sys, zipfile, json

REPO = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(REPO, 'playables')
GAMES = ['neon-swarm', 'starforge-merge', 'prism-blocks', 'kingdom-keep', 'tidecaster', 'paper-fairways']
ADAPTER = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'adapter.js')).read().strip()
SDK = '<script src="https://www.youtube.com/game_api/v1"></script>'
BANNED = ['localStorage', 'sessionStorage', 'indexedDB', 'visibilitychange', 'document.hidden', 'visibilityState',
          'navigator.vibrate', 'navigator.language', 'window.open', 'fetch(', 'XMLHttpRequest', 'WebSocket',
          'eval(', 'new Function', 'Worker(', '<link', '@import']

report = {}
for g in GAMES:
    src = open(os.path.join(REPO, g, 'index.html'), encoding='utf8').read()
    theme = re.search(r'theme-color" content="([^"]+)"', src).group(1)
    title = re.search(r'<title>([^<]+)</title>', src).group(1)
    css = ('#pa-load{position:fixed;inset:0;z-index:2147483647;background:%s;color:#fff;display:flex;flex-direction:column;'
           'align-items:center;justify-content:center;gap:14px;font:700 22px system-ui,-apple-system,"Segoe UI",sans-serif;'
           'letter-spacing:2px;text-transform:uppercase}#pa-load i{width:34px;height:34px;border:4px solid rgba(255,255,255,.25);'
           'border-top-color:#fff;border-radius:50%%;animation:pa-spin .8s linear infinite}#pa-load small{font-size:13px;opacity:.75;letter-spacing:3px}'
           '@keyframes pa-spin{to{transform:rotate(360deg)}}'
           '.pa-yt #bSnd,.pa-yt #bSound,.pa-yt #bSound2{display:none!important}') % theme
    head_add = '\n' + SDK + '\n<script>\n' + ADAPTER + '\n</script>\n<style>' + css + '</style>\n'
    assert src.count('<head>') == 1 and src.count('<body>') == 1
    out = src.replace('<head>', '<head>' + head_add, 1)
    out = out.replace('<body>', '<body>\n<div id="pa-load"><b>%s</b><i></i><small>Loading</small></div>' % title, 1)
    # the game's own script is the last <script> block
    i = out.rindex('<script>') + len('<script>')
    j = out.rindex('</script>')
    code = out[i:j]
    code = code.replace('localStorage', 'PA.store')
    code = re.sub(r"document\.addEventListener\(\s*'visibilitychange'\s*,", 'PA.onVis(', code)
    code = code.replace('document.hidden', 'PA.hidden')
    code = code.replace('if(navigator.vibrate)navigator.vibrate(ms)', '')
    code = 'PA.boot(function(){' + code + '\n});\n'
    out = out[:i] + code + out[j:]
    # checks on the game code only (the adapter mentions none of these either)
    body = out[out.index('</style>', out.index('pa-spin')):]
    left = [b for b in BANNED if b in body or b in ADAPTER]
    assert not left, (g, left)
    urls = [u for u in re.findall(r'https?://[^\s"\'<>)]+', out) if 'www.w3.org/2000/svg' not in u]
    assert urls == ['https://www.youtube.com/game_api/v1'], (g, urls)
    d = os.path.join(OUT, g)
    os.makedirs(d, exist_ok=True)
    open(os.path.join(d, 'index.html'), 'w', encoding='utf8').write(out)
    os.makedirs(os.path.join(OUT, 'zips'), exist_ok=True)
    zp = os.path.join(OUT, 'zips', g + '.zip')
    with zipfile.ZipFile(zp, 'w', zipfile.ZIP_DEFLATED) as z:
        zi = zipfile.ZipInfo('index.html', date_time=(2026, 12, 15, 0, 0, 0))
        zi.compress_type = zipfile.ZIP_DEFLATED
        z.writestr(zi, out.encode('utf8'))
    report[g] = {'html_bytes': len(out.encode('utf8')), 'zip_bytes': os.path.getsize(zp)}
print(json.dumps(report, indent=1))
