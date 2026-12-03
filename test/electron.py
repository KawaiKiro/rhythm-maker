import asyncio, os, glob
from playwright.async_api import async_playwright
ELEC='/home/claude/rhythm/node_modules/electron/dist/electron'
async def run(p, step):
    app=await p._electron.launch(executable_path=ELEC,args=['/home/claude/rhythm','--no-sandbox'],env={**os.environ,'ELECTRON_DISABLE_SANDBOX':'1'})
    w=await app.first_window(); errs=[]
    w.on('pageerror',lambda e:errs.append(str(e)))
    await w.wait_for_timeout(1500)
    print(step,'native:',await w.evaluate('!!window.rmLib'))
    if step=='first':
        await w.set_input_files('#file','test/beat140.wav')
        await w.wait_for_selector('#setup:not(.hide)',timeout=60000)
        await w.click('#half'); await w.wait_for_timeout(500)
    print(step,'list:',(await w.inner_text('#libList')).replace('\n',' | '))
    if step=='second':
        await w.click('.pick'); await w.wait_for_selector('#setup:not(.hide)',timeout=60000)
        print('bpm:',await w.input_value('#bpm'))
    ud=await app.evaluate('({app})=>app.getPath("userData")')
    print('files:',glob.glob(ud+'/library/**',recursive=True)[:5])
    print('errors',errs)
    await app.close()
async def main():
    async with async_playwright() as p:
        await run(p,'first'); await run(p,'second')
asyncio.run(main())
