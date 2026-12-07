import base64, sys, subprocess, time, os
from playwright.sync_api import sync_playwright

ROOT = '/home/claude/tools'
OUT = sys.argv[1]
scenes = sys.argv[2].split(',')
extra = sys.argv[3] if len(sys.argv) > 3 else ''

srv = subprocess.Popen(['python3', '-m', 'http.server', '8765', '--bind', '127.0.0.1'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        for s in scenes:
            pg = b.new_page()
            pg.on('console', lambda m: print('console:', m.text))
            pg.on('pageerror', lambda e: print('PAGEERROR:', e))
            t = time.time()
            pg.goto(f'http://127.0.0.1:8765/pano/render.html?scene={s}{extra}')
            pg.wait_for_function('window.__done === true', timeout=600000)
            data = pg.evaluate('window.__result')
            open(os.path.join(OUT, f'{s}.jpg'), 'wb').write(base64.b64decode(data.split(',')[1]))
            print(s, 'done in', round(time.time() - t, 1), 's')
            pg.close()
        b.close()
finally:
    srv.terminate()
