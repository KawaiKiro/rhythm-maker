import asyncio, shutil
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        ctxdir='/tmp/pwprof'; shutil.rmtree(ctxdir,ignore_errors=True)
        c=await p.chromium.launch_persistent_context(ctxdir,executable_path='/usr/bin/google-chrome',viewport={'width':1280,'height':900},args=['--autoplay-policy=no-user-gesture-required'])
        pg=await c.new_page(); errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto('file:///home/claude/rhythm/app/index.html')
        print('empty:', await pg.inner_text('#libList'))
        shutil.copy('test/beat140.wav','/tmp/Second Song.wav')
        await pg.set_input_files('#file',['test/beat140.wav','/tmp/Second Song.wav'])
        await pg.wait_for_selector('#setup:not(.hide)',timeout=60000)
        await pg.click('#dbl')
        await pg.wait_for_timeout(500)
        print('after add:', (await pg.inner_text('#libList')).replace('\n',' | '))
        await pg.reload(); await pg.wait_for_timeout(800)
        print('after reload:', (await pg.inner_text('#libList')).replace('\n',' | '))
        await pg.click('.pick >> text=beat140')
        await pg.wait_for_selector('#setup:not(.hide)',timeout=60000)
        print('bpm restored:', await pg.input_value('#bpm'))
        await pg.screenshot(path='test/lib.png',full_page=True)
        await pg.click('.del >> nth=0'); await pg.click('.del >> nth=0'); await pg.wait_for_timeout(300)
        print('after delete:', (await pg.inner_text('#libList')).replace('\n',' | '))
        print('errors',errs); await c.close()
asyncio.run(main())
