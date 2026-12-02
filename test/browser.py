import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--autoplay-policy=no-user-gesture-required'])
        pg=await b.new_page(viewport={'width':1280,'height':800})
        errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        pg.on('console',lambda m:errs.append('console:'+m.text) if m.type=='error' else None)
        await pg.goto('file:///home/claude/rhythm/app/index.html')
        await pg.set_input_files('#file','/home/claude/rhythm/test/beat140.wav')
        await pg.wait_for_selector('#setup:not(.hide)',timeout=60000)
        print('meta',await pg.inner_text('#songMeta'))
        print('cards',await pg.inner_text('#cards'))
        await pg.screenshot(path='/home/claude/rhythm/test/menu.png',full_page=True)
        await pg.click('#auto'); await pg.click('[data-d=MAXIMUM]'); await pg.click('#go')
        await pg.wait_for_timeout(6000)
        await pg.screenshot(path='/home/claude/rhythm/test/game.png')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
        await pg.click('#quit'); await pg.click('#auto')
        await pg.click('[data-k="5"]'); await pg.click('#go')
        await pg.wait_for_timeout(3500)
        for _ in range(10):
            await pg.keyboard.down('Space'); await pg.wait_for_timeout(40); await pg.keyboard.up('Space'); await pg.wait_for_timeout(200)
        await pg.screenshot(path='/home/claude/rhythm/test/game5.png')
        print('errors',errs)
        await b.close()
asyncio.run(main())
