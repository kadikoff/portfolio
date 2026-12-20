"""Пересобирает assets/js/data/textures.js (base64-копии скриншотов для WebGL на file://).
Запуск из папки 08_showreel: python3 docs/build_textures.py"""
import base64, io, glob
from PIL import Image

out = {}
for f in sorted(glob.glob('assets/img/works/*.jpg')):
    im = Image.open(f).convert('RGB')
    if f.endswith('-long-m.jpg'): continue
    im.thumbnail((2048, 3840) if f.endswith('-long.jpg') else (1920, 1920))   # длинные страницы для шоурила
    b = io.BytesIO()
    im.save(b, 'JPEG', quality=86, optimize=True)
    out[f] = 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()

js = ('/* Копии скриншотов в base64 — нужны только при открытии сайта с диска (file://):\n'
      '   там браузер запрещает WebGL читать обычные картинки. Пересобрать: python3 docs/build_textures.py */\n'
      'window.SR = window.SR || {};\nSR.textures = {\n'
      + ',\n'.join(f'  "{k}": "{v}"' for k, v in out.items()) + '\n};\n')
open('assets/js/data/textures.js', 'w').write(js)
print(len(out), 'textures')
