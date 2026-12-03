import asyncio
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
        await pg.click('#openSet')
        await pg.click('.bind[data-i="0"]'); await pg.keyboard.press('KeyA')
        await pg.click('.bind[data-i="1"]'); await pg.keyboard.press('KeyK')   # swap with lane 4
        print('binds4', await pg.inner_text('#binds'), '|', await pg.inner_text('#bindMsg'))
        await pg.screenshot(path='/home/claude/rhythm/test/set_keys.png')
        await pg.click('#tabs [data-tab=sound]')
        await pg.fill('#vMusic','40'); await pg.dispatch_event('#vMusic','input')
        await pg.select_option('#hitType','drum'); await pg.click('#hitTest')
        await pg.screenshot(path='/home/claude/rhythm/test/set_sound.png')
        await pg.keyboard.press('Escape')
        print('hint', await pg.inner_text('#keyhint'), '|', await pg.inner_text('#setSum'))
        print('store', await pg.evaluate("localStorage.getItem('rm.binds')+' '+localStorage.getItem('rm.vol')"))
        await pg.click('#go'); await pg.wait_for_timeout(3000)
        for _ in range(6):
            await pg.keyboard.down('KeyA'); await pg.wait_for_timeout(40); await pg.keyboard.up('KeyA'); await pg.wait_for_timeout(150)
        await pg.keyboard.press('Escape'); await pg.click('#pauseSet')
        await pg.screenshot(path='/home/claude/rhythm/test/set_pause.png')
        await pg.keyboard.press('Escape'); await pg.click('#resume'); await pg.wait_for_timeout(800)
        await pg.screenshot(path='/home/claude/rhythm/test/game_bind.png')
        print('gain', await pg.evaluate("1"))
        print('errors',errs)
        await b.close()
asyncio.run(main())
