"""Turn a store line of wpct.html into a download link, once the store has approved the mod.

Usage: python3 tools/wpct_loja.py modrinth|curseforge
"""
from pathlib import Path
import re
import sys

LINKS = {'modrinth': 'https://modrinth.com/mod/when-prophecy-comes-true',
         'curseforge': 'https://www.curseforge.com/minecraft/mc-mods/when-prophecy-comes-true'}
NAMES = {'modrinth': 'Modrinth', 'curseforge': 'CurseForge'}


def turn_on(html, store):
    """The page with that store linked; unchanged when it already is."""
    return re.sub(rf'(<li data-loja="{store}"><b>{NAMES[store]}</b>)<span>.*?</span>',
                  lambda m: f'{m.group(1)}<a href="{LINKS[store]}">Baixar no {NAMES[store]}</a>', html)


if __name__ == '__main__':
    if len(sys.argv) != 2 or sys.argv[1] not in LINKS:
        raise SystemExit(__doc__)
    page = Path(__file__).resolve().parent.parent / 'wpct.html'
    page.write_text(turn_on(page.read_text(encoding='utf-8'), sys.argv[1]), encoding='utf-8')
