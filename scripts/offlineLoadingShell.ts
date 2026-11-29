/**
 * Shared offline single-file HTML loading shell & progressive asset hydration builder.
 *
 * Injects an instant-paint full-screen loading overlay (`#tongpin-offline-loader`) at the top
 * of `<body>` that displays "Loading: 资源内联与解压中..." with live percentage updates across:
 *   1. Streaming HTML parse of inlined CSS/JS payload chunks (8% -> 44%)
 *   2. Dynamic CSS stylesheet injection into <head> (45% -> 65%)
 *   3. JS payload reassembly, memory cleanup & script parsing/execution (66% -> 88%)
 *   4. Runtime initialization & React root mount (88% -> 100% -> fade out)
 *
 * Eliminates long white screens on iOS Safari / Android mobile browsers when opening 3MB+
 * self-contained offline HTML files.
 */

export interface OfflineCssPayload {
  name: string;
  content: string;
  bytes: number;
}

export interface OfflineJsPayload {
  name: string;
  content: string;
  bytes: number;
  isModule: boolean;
}

export interface OfflineLoaderTemplateOptions {
  /** Subtitle displayed under the brand title (e.g. '离线完全包' or 'iOS 单文件离线包') */
  variantLabel?: string;
  /** Number of chunks to split large JS payloads into so progress ticks up during HTML parsing */
  jsChunkCount?: number;
}

const SCRIPT_CLOSE_PATTERN = /(<\/)(script)/gi;

/**
 * Losslessly neutralizes `</script` sequences so raw CSS/JS can safely reside inside
 * `<script type="text/plain">` payload tags without prematurely closing the tag.
 */
export function escapeForPlaintextScriptTag(raw: string): string {
  return raw.replace(SCRIPT_CLOSE_PATTERN, '$1__TP_SC__$2');
}

/**
 * Splits a large payload string into `targetChunks` slices without cutting inside
 * `data:image/...;base64,...` URIs or `</__TP_SC__script` sentinel sequences.
 */
function splitPayloadSafely(escapedContent: string, targetChunks: number): string[] {
  const minChunkSize = 96 * 1024; // Avoid unnecessary fragmentation on small scripts
  if (targetChunks <= 1 || escapedContent.length <= minChunkSize * 2) {
    return [escapedContent];
  }

  const effectiveChunks = Math.max(
    2,
    Math.min(targetChunks, Math.floor(escapedContent.length / minChunkSize))
  );
  const idealStep = Math.ceil(escapedContent.length / effectiveChunks);
  const chunks: string[] = [];
  let cursor = 0;

  while (cursor < escapedContent.length) {
    if (chunks.length >= effectiveChunks - 1) {
      chunks.push(escapedContent.slice(cursor));
      break;
    }

    let cut = Math.min(cursor + idealStep, escapedContent.length);

    // Search forward for a clean delimiter that cannot be inside a base64 token or tag name
    const scanLimit = Math.min(escapedContent.length, cut + 65536);
    let safeCut = -1;
    for (let i = cut; i < scanLimit; i++) {
      const ch = escapedContent[i];
      if (ch === '\n' || ch === ';' || ch === '}' || ch === ' ') {
        safeCut = i + 1;
        break;
      }
    }

    if (safeCut !== -1 && safeCut > cursor) {
      cut = safeCut;
    }

    chunks.push(escapedContent.slice(cursor, cut));
    cursor = cut;
  }

  return chunks.filter((c) => c.length > 0);
}

/**
 * Minimal critical styles placed in `<head>` so the full-screen loading overlay paints
 * immediately before any heavy Tailwind CSS or JS bundle is parsed on mobile devices.
 */
export function buildOfflineLoaderHeadStyle(): string {
  return `<style id="tongpin-offline-loader-style">
#tongpin-offline-loader{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:max(24px,env(safe-area-inset-top)) 20px max(24px,env(safe-area-inset-bottom));background:radial-gradient(circle at 50% 0%,rgba(37,84,199,.10),transparent 52%),#F7F8FA;color:#111827;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Helvetica Neue",sans-serif;-webkit-font-smoothing:antialiased;transition:opacity .28s ease,visibility .28s ease;box-sizing:border-box}
#tongpin-offline-loader.tp-loader-done{opacity:0;visibility:hidden;pointer-events:none}
#tongpin-offline-loader *{box-sizing:border-box}
.tp-loader-card{width:100%;max-width:348px;background:#FFFFFF;border:1px solid #E5E7EB;border-radius:20px;padding:28px 24px 24px;box-shadow:0 16px 40px -16px rgba(15,23,42,.12),0 2px 8px rgba(15,23,42,.04);text-align:center}
.tp-loader-emblem{position:relative;width:54px;height:54px;margin:0 auto 16px;display:flex;align-items:center;justify-content:center;border-radius:16px;background:rgba(37,84,199,.08);color:#2554C7}
.tp-loader-ring{position:absolute;inset:-4px;border-radius:20px;border:2px solid rgba(37,84,199,.14);border-top-color:#2554C7;animation:tpSpin .95s linear infinite}
@keyframes tpSpin{to{transform:rotate(360deg)}}
.tp-loader-brand{font-size:17px;font-weight:700;letter-spacing:-.01em;color:#0F172A;margin:0}
.tp-loader-variant{font-size:11px;font-weight:600;color:#2554C7;margin:4px 0 18px;letter-spacing:.03em}
.tp-loader-status-row{display:flex;align-items:baseline;justify-content:space-between;gap:10px;margin-bottom:8px;text-align:left}
.tp-loader-title{font-size:13px;font-weight:600;color:#1E293B;line-height:1.4}
.tp-loader-pct{font-size:20px;font-weight:700;color:#2554C7;font-variant-numeric:tabular-nums;line-height:1;flex-shrink:0}
.tp-loader-track{width:100%;height:7px;border-radius:999px;background:#E2E8F0;overflow:hidden;position:relative}
.tp-loader-bar{height:100%;width:6%;border-radius:999px;background:linear-gradient(90deg,#2554C7 0%,#3B82F6 100%);transition:width .18s ease-out}
.tp-loader-stage{margin:11px 0 0;font-size:12px;color:#64748B;line-height:1.45;min-height:18px}
.tp-loader-error{display:none;margin-top:14px;padding:10px 12px;border-radius:10px;background:#FEF2F2;border:1px solid #FECACA;color:#B91C1C;font-size:12px;text-align:left;line-height:1.5}
.tp-loader-retry{margin-top:8px;padding:6px 12px;border:none;border-radius:8px;background:#2554C7;color:#FFFFFF;font-size:12px;font-weight:600;cursor:pointer}
</style>`;
}

/**
 * Full-screen overlay HTML + tiny synchronous progress controller injected at the very top
 * of `<body>`, before any heavy CSS/JS payloads so the first frame renders instantaneously.
 */
export function buildOfflineLoaderOverlayMarkup(variantLabel = '离线完全包'): string {
  const safeLabel = variantLabel
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  return `<div id="tongpin-offline-loader" role="status" aria-live="polite" aria-label="离线资源加载进度">
      <div class="tp-loader-card">
        <div class="tp-loader-emblem" aria-hidden="true">
          <div class="tp-loader-ring"></div>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
            <path d="M8 10h.01"></path>
            <path d="M12 10h.01"></path>
            <path d="M16 10h.01"></path>
          </svg>
        </div>
        <h1 class="tp-loader-brand">同频演练室</h1>
        <div class="tp-loader-variant">${safeLabel}</div>
        <div class="tp-loader-status-row">
          <span class="tp-loader-title" id="tp-loader-title">Loading: 资源内联与解压中...</span>
          <span class="tp-loader-pct" id="tp-loader-pct">6%</span>
        </div>
        <div class="tp-loader-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="6" id="tp-loader-track">
          <div class="tp-loader-bar" id="tp-loader-bar"></div>
        </div>
        <p class="tp-loader-stage" id="tp-loader-stage">正在准备离线单文件容器...</p>
        <div class="tp-loader-error" id="tp-loader-error"></div>
      </div>
    </div>
    <script id="tongpin-offline-loader-ctrl">
(function(){
  var pct=6,done=false;
  var elOverlay=document.getElementById('tongpin-offline-loader');
  var elPct=document.getElementById('tp-loader-pct');
  var elBar=document.getElementById('tp-loader-bar');
  var elTrack=document.getElementById('tp-loader-track');
  var elStage=document.getElementById('tp-loader-stage');
  var elErr=document.getElementById('tp-loader-error');
  function render(p,stage){
    if(done)return;
    var next=Math.max(pct,Math.min(100,Math.round(p)));
    pct=next;
    if(elPct)elPct.textContent=next+'%';
    if(elBar)elBar.style.width=next+'%';
    if(elTrack)elTrack.setAttribute('aria-valuenow',String(next));
    if(stage&&elStage)elStage.textContent=stage;
  }
  function finish(){
    if(done)return;
    render(100,'加载完成，即将进入演练室...');
    done=true;
    setTimeout(function(){
      if(elOverlay)elOverlay.classList.add('tp-loader-done');
      setTimeout(function(){
        if(elOverlay&&elOverlay.parentNode)elOverlay.parentNode.removeChild(elOverlay);
        var st=document.getElementById('tongpin-offline-loader-style');
        if(st&&st.parentNode)st.parentNode.removeChild(st);
      },320);
    },120);
  }
  function fail(msg){
    if(done)return;
    if(elStage)elStage.textContent='离线资源解析遇到异常';
    if(elErr){
      elErr.style.display='block';
      elErr.textContent=String(msg||'脚本解析失败，请刷新页面重试。');
      var btn=document.createElement('button');
      btn.type='button';
      btn.className='tp-loader-retry';
      btn.textContent='重新加载';
      btn.onclick=function(){window.location.reload();};
      elErr.appendChild(document.createElement('br'));
      elErr.appendChild(btn);
    }
  }
  window.__TP_STEP__=render;
  window.__TONGPIN_OFFLINE_LOADER__={
    setProgress:render,
    finish:finish,
    fail:fail,
    getProgress:function(){return pct;}
  };
})();
    </script>`;
}

/**
 * Serializes CSS & JS payloads into inert `<script type="text/plain">` chunks with live
 * parse-time progress checkpoints and appends the progressive CSS-injection + JS-unpack
 * bootstrap runner.
 */
export function buildProgressivePayloadAndRunner(
  cssPayloads: OfflineCssPayload[],
  jsPayloads: OfflineJsPayload[],
  options: OfflineLoaderTemplateOptions = {}
): string {
  const jsChunkCount = options.jsChunkCount ?? 8;
  const parts: string[] = [];

  // 1. Emit inert CSS payload blocks + streaming parse checkpoints (8% -> 18%)
  const cssCount = cssPayloads.length;
  cssPayloads.forEach((css, index) => {
    const escapedCss = escapeForPlaintextScriptTag(css.content);
    const safeName = css.name.replace(/"/g, '&quot;');
    parts.push(
      `<script type="text/plain" data-tongpin-css="${index}" data-name="${safeName}" data-bytes="${css.bytes}">${escapedCss}</script>`
    );
    const parsePct = 8 + Math.round(((index + 1) / Math.max(1, cssCount)) * 10);
    parts.push(
      `<script>window.__TP_STEP__&&window.__TP_STEP__(${parsePct},'已读取内联样式资源 (${index + 1}/${cssCount})...');</script>`
    );
  });

  // 2. Emit inert chunked JS payload blocks + streaming parse checkpoints (18% -> 46%)
  interface ChunkSpec {
    bundleIndex: number;
    chunkIndex: number;
    name: string;
    isModule: boolean;
    bytes: number;
    text: string;
  }
  const allJsChunks: ChunkSpec[] = [];
  jsPayloads.forEach((js, bundleIndex) => {
    const escapedJs = escapeForPlaintextScriptTag(js.content);
    const slices = splitPayloadSafely(escapedJs, jsChunkCount);
    slices.forEach((slice, chunkIndex) => {
      allJsChunks.push({
        bundleIndex,
        chunkIndex,
        name: js.name,
        isModule: js.isModule,
        bytes: Buffer.byteLength(slice, 'utf-8'),
        text: slice,
      });
    });
  });

  const totalJsChunks = allJsChunks.length;
  allJsChunks.forEach((chunk, flatIdx) => {
    const safeName = chunk.name.replace(/"/g, '&quot;');
    parts.push(
      `<script type="text/plain" data-tongpin-js-bundle="${chunk.bundleIndex}" data-chunk="${chunk.chunkIndex}" data-name="${safeName}" data-module="${chunk.isModule ? '1' : '0'}" data-bytes="${chunk.bytes}">${chunk.text}</script>`
    );
    const parsePct = 18 + Math.round(((flatIdx + 1) / Math.max(1, totalJsChunks)) * 28);
    parts.push(
      `<script>window.__TP_STEP__&&window.__TP_STEP__(${parsePct},'正在读取离线主程序分片 (${flatIdx + 1}/${totalJsChunks})...');</script>`
    );
  });

  // 3. Progressive bootstrap runner: yields paint frames between CSS injection & JS parsing
  const runnerScript = `<script id="tongpin-offline-bootstrap-runner">
(function(){
  var loader=window.__TONGPIN_OFFLINE_LOADER__;
  var restoreRe=new RegExp('<\\/__TP_SC__(script)','gi');
  function restore(raw){return raw.replace(restoreRe,'</$1');}
  function nextPaint(fn){
    var called=false;
    function run(){if(called)return;called=true;fn();}
    if(typeof window.requestAnimationFrame==='function'){
      window.requestAnimationFrame(function(){setTimeout(run,0);});
    }
    setTimeout(run,45);
  }
  function startBootstrap(){
    try{
      var cssNodes=Array.prototype.slice.call(document.querySelectorAll('script[data-tongpin-css]'));
      var jsNodes=Array.prototype.slice.call(document.querySelectorAll('script[data-tongpin-js-bundle]'));
      var totalCss=cssNodes.length;
      var cssIdx=0;

      function injectNextCss(){
        if(cssIdx>=totalCss){
          if(loader)loader.setProgress(66,'样式注入完成，准备解压脚本...');
          nextPaint(unpackAndExecuteJs);
          return;
        }
        var node=cssNodes[cssIdx];
        var name=node.getAttribute('data-name')||('bundle-'+cssIdx+'.css');
        var rawCss=restore(node.textContent||'');
        var styleEl=document.createElement('style');
        styleEl.setAttribute('data-inlined-from',name);
        styleEl.textContent=rawCss;
        document.head.appendChild(styleEl);
        if(node.parentNode)node.parentNode.removeChild(node);
        cssIdx+=1;
        var pct=48+Math.round((cssIdx/Math.max(1,totalCss))*18);
        if(loader)loader.setProgress(pct,'正在注入内联样式表 ('+cssIdx+'/'+totalCss+')...');
        nextPaint(injectNextCss);
      }

      function unpackAndExecuteJs(){
        var bundleMap={};
        var bundleOrder=[];
        var totalChunks=jsNodes.length;
        var chunkIdx=0;

        function readNextChunkBatch(){
          var batchEnd=Math.min(totalChunks,chunkIdx+2);
          while(chunkIdx<batchEnd){
            var node=jsNodes[chunkIdx];
            var bId=node.getAttribute('data-tongpin-js-bundle')||'0';
            if(!bundleMap[bId]){
              bundleMap[bId]={
                parts:[],
                isModule:node.getAttribute('data-module')==='1',
                name:node.getAttribute('data-name')||'bundle.js'
              };
              bundleOrder.push(bId);
            }
            bundleMap[bId].parts.push(node.textContent||'');
            if(node.parentNode)node.parentNode.removeChild(node);
            chunkIdx+=1;
          }
          var pct=66+Math.round((chunkIdx/Math.max(1,totalChunks))*16);
          if(loader)loader.setProgress(pct,'正在解压脚本分片 ('+chunkIdx+'/'+totalChunks+')...');
          if(chunkIdx<totalChunks){
            nextPaint(readNextChunkBatch);
            return;
          }
          if(loader)loader.setProgress(85,'正在解析与执行主程序脚本...');
          nextPaint(function(){executeBundles(bundleOrder,bundleMap,0);});
        }

        readNextChunkBatch();
      }

      function watchRootMountFallback(){
        var rootEl=document.getElementById('root');
        if(!rootEl||!loader)return;
        if(rootEl.childNodes.length>0){
          setTimeout(function(){loader.finish();},180);
          return;
        }
        if(typeof MutationObserver==='function'){
          var obs=new MutationObserver(function(){
            if(rootEl.childNodes.length>0){
              obs.disconnect();
              setTimeout(function(){loader.finish();},180);
            }
          });
          obs.observe(rootEl,{childList:true});
        }
      }

      function executeBundles(order,map,idx){
        if(idx>=order.length){
          if(loader)loader.setProgress(90,'脚本解析完成，正在挂载演练室界面...');
          watchRootMountFallback();
          return;
        }
        var item=map[order[idx]];
        var code=restore(item.parts.join(''));
        item.parts.length=0;
        try{
          var sc=document.createElement('script');
          if(item.isModule)sc.type='module';
          sc.setAttribute('data-executed-from',item.name);
          sc.textContent=code;
          document.body.appendChild(sc);
        }catch(err){
          if(loader)loader.fail('脚本执行失败：'+(err&&err.message?err.message:String(err)));
          return;
        }
        var pct=85+Math.round(((idx+1)/Math.max(1,order.length))*5);
        if(loader)loader.setProgress(pct,'正在解析主程序脚本 ('+(idx+1)+'/'+order.length+')...');
        nextPaint(function(){executeBundles(order,map,idx+1);});
      }

      if(loader)loader.setProgress(48,'正在注入内联样式表 (CSS)...');
      nextPaint(injectNextCss);
    }catch(err){
      if(loader)loader.fail('离线资源解压失败：'+(err&&err.message?err.message:String(err)));
    }
  }

  window.addEventListener('error',function(ev){
    if(loader&&loader.getProgress()<98){
      loader.fail('运行初始化出错：'+(ev&&ev.message?ev.message:'未知错误'));
    }
  });

  if(document.readyState==='loading'){
    document.addEventListener('DOMContentLoaded',function(){nextPaint(startBootstrap);},{once:true});
  }else{
    nextPaint(startBootstrap);
  }
})();
    </script>`;

  parts.push(runnerScript);
  return parts.join('\n    ');
}
