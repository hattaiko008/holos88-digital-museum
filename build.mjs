import {applyArticleReleases} from './lib/article-release.mjs';
import {buildCover} from './lib/cover.mjs';
import {loadArticles,articleWindows,buildArticles,collectionArticleLinks} from './lib/articles.mjs';
import { readFile, writeFile, access, cp, mkdir, rm, readdir } from 'node:fs/promises';
import {buildEditorial} from './lib/editorial.mjs';
import {buildReconstruction} from './lib/reconstruction.mjs';
import {buildApprovedEchoText} from './lib/approved-echo-text.mjs';
import {buildApprovedFive} from './lib/approved-five.mjs';
import {buildMemberWindowPreviews} from './lib/member-window-previews.mjs';
import {buildPublicationCopyright} from './lib/publication-copyright.mjs';
const data = JSON.parse(await readFile(new URL('./collection.json',import.meta.url),'utf8'));
await cp(new URL('./collection.json',import.meta.url),new URL('./dist/collection.json',import.meta.url),{force:true});
await mkdir(new URL('./dist/assets/collection/',import.meta.url),{recursive:true});
await cp(new URL('./content/assets/collection/',import.meta.url),new URL('./dist/assets/collection/',import.meta.url),{recursive:true,force:true});
await rm(new URL('./dist/assets/social/',import.meta.url),{recursive:true,force:true});
await mkdir(new URL('./dist/assets/social/',import.meta.url),{recursive:true});
await cp(new URL('./content/assets/social/',import.meta.url),new URL('./dist/assets/social/',import.meta.url),{recursive:true,force:true});
const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const articles=await loadArticles(data);
data.articleLinks=collectionArticleLinks(articles);
const ids = new Set();
for (const o of data.objects) {
  if(ids.has(o.id)) throw new Error('Duplicate object ID');
  ids.add(o.id);
  if(o.image.src) {
    if(!o.image.rights || !o.image.sourceUrl) throw new Error('Missing image rights: '+o.id);
    if(!/^https?:\/\//.test(o.image.src)) await access(new URL('./dist/'+o.image.src,import.meta.url));
  }
}
const cards = data.objects.map((o,i)=>`<article class="object-card" data-slug="${escape(o.slug)}"><button class="object-button" data-object="${escape(o.slug)}" aria-label="${escape(o.title)} — 標本プレビュー"><span class="object-image ${o.slug==='moon'?'dark':o.slug==='petroleum'?'contain':''}">${o.image.src?`<img src="${escape(o.image.src)}" alt="${escape(o.image.alt)}" width="800" height="800" ${i>3?'loading="lazy"':''}>`:`<span class="object-placeholder"><span class="placeholder-id">${escape(o.id)}</span><span class="placeholder-name">${escape(o.title)}</span><span class="placeholder-label">IMAGE FORTHCOMING / 画像準備中</span></span>`}</span><span class="object-type">${escape(o.types[0])}</span><span class="object-id">${escape(o.id)}</span><h3>${escape(o.title)}</h3><p class="object-caption">${escape(o.caption)}</p></button></article>`).join('\n');
const filters = ['ALL',...data.exploreBy].map(t=>`<button type="button" data-filter="${t}" aria-pressed="${t==='ALL'}">${t}</button>`).join('');
const route = data.relationshipPreview.map((r,i)=>(i?'<span class="arrow" aria-hidden="true">→</span>':'')+`<button type="button" data-relation="${r.id}" aria-pressed="${i===0}">${escape(r.title)}</button>`).join('');
let html=await readFile(new URL('./home.template.html',import.meta.url),'utf8');
html=html.replace('{{COVER}}',await buildCover(articles)).replace('{{ARTICLE_WINDOWS}}',articleWindows(articles)).replace('{{CARDS}}',cards).replace('{{FILTERS}}',filters).replace('{{PATH}}',route).replace('{{DATA}}',JSON.stringify(data).replace(/</g,'\\u003c'));
// Only the approved Survivor Tree entry gains a destination; HOME styling and data stay intact.
html=html.replace(/<button class="object-button" data-object="survivor-tree"([\s\S]*?)<\/button>/,(_match,body)=>`<a class="object-button" href="/objects/survivor-tree.html"${body.replace(' — 標本プレビュー',' — 収蔵記録')}</a>`);
await writeFile(new URL('./dist/index.html',import.meta.url),html);
await rm(new URL('./dist/legacy/',import.meta.url),{recursive:true,force:true});
await mkdir(new URL('./dist/legacy/',import.meta.url),{recursive:true});
const legacyHtml=html.replace(/\b(href|src)="(?!\/|#|[a-z]+:)([^"]+)"/gi,'$1="/$2"');
await writeFile(new URL('./dist/legacy/index.html',import.meta.url),legacyHtml);
console.log(`Built HOME: ${data.objects.length} objects, ${data.objects.filter(o=>o.image.src).length} licensed images.`);
await buildEditorial(data,articles);
await buildArticles(articles);
await buildReconstruction();
await buildApprovedEchoText();
await buildApprovedFive();
await buildMemberWindowPreviews();
await applyArticleReleases(import.meta.dirname);
await rm(new URL('./dist/prototype/',import.meta.url),{recursive:true,force:true});
await mkdir(new URL('./dist/prototype/',import.meta.url),{recursive:true});
const prototypeSource=new URL('./prototype/reconstruction-01/',import.meta.url);
const prototypeTarget=new URL('./dist/prototype/',import.meta.url);
for(const entry of await readdir(prototypeSource)){
  if(entry==='memos')continue;
  await cp(new URL(entry,prototypeSource),new URL(entry,prototypeTarget),{recursive:true,force:true});
}
await cp(new URL('./content/editorial-status.json',import.meta.url),new URL('./dist/prototype/editorial-status.json',import.meta.url));
// Keep the approved THINKING CARD BOX source available to the editorial room,
// while withholding the complete HOME block from the public artifact.
{
  const homeTarget=new URL('index.html',prototypeTarget);
  let homeDocument=await readFile(homeTarget,'utf8');
  homeDocument=homeDocument.replace(/<!-- THINKING_BOX_START -->[\s\S]*?<!-- THINKING_BOX_END -->/,'');
  await writeFile(homeTarget,homeDocument);
}
const editorialStatus=JSON.parse(await readFile(new URL('./content/editorial-status.json',import.meta.url),'utf8'));
const approvedArticles=new Set(editorialStatus.articles.filter(article=>['approved','published'].includes(article.stage)).map(article=>article.file));
const taxonomy=JSON.parse(await readFile(new URL('./content/article-taxonomy.json',import.meta.url),'utf8'));
const articleDirectory=new URL('./dist/prototype/articles/',import.meta.url);
const worldLabels={life:'LIFE / 暮らしと生命',earth:'EARTH / 地球と自然',human:'HUMAN / 人間と社会',time:'TIME / 時間と記憶',imagination:'IMAGINATION / 思想と表現',making:'MAKING / 手と技術',cosmos:'COSMOS / 天体と未知'};
const fieldLabels={philosophy:'哲学・思想',politics:'政治・権力',history:'歴史・記憶',science:'科学・自然観察',body:'身体・養生',care:'ケア・関係',technology:'技術・メディア',ecology:'環境・土地',arts:'芸術・表現',economy:'経済・暮らし',museum:'博物館・知識',everyday:'暮らし・エッセイ',culture:'文化・社会'};
const taxonomyBlock=(file,data)=>`<nav class="article-taxonomy" aria-label="この記事の世界とテーマ"><p>WORLDS, FIELDS &amp; THREADS / 関係を辿る</p><div class="article-worlds">${data.worlds.map(world=>`<a href="/prototype/worlds.html#world-${world}">${worldLabels[world]}</a>`).join('')}</div><div class="article-fields">${data.fields.map(field=>`<a href="/prototype/worlds.html#field-${field}">${fieldLabels[field]||field}</a>`).join('')}</div><div class="article-tags">${data.tags.map(tag=>`<span>#${escape(tag)}</span>`).join('')}</div></nav>`;
const feedbackBlock=(file,title)=>`<style>.reader-feedback{--feedback-paper:#e5ddd0;--feedback-ink:#1b1a17;--feedback-line:rgba(27,26,23,.35);margin:0;padding:clamp(4rem,8vw,8rem) clamp(1.2rem,6vw,7rem);display:grid;grid-template-columns:minmax(220px,.72fr) minmax(300px,1.28fr);gap:clamp(2rem,7vw,8rem);background:var(--feedback-paper);color:var(--feedback-ink);border-top:1px solid var(--feedback-line);border-bottom:1px solid var(--feedback-line);font-family:Arial,"Hiragino Kaku Gothic ProN","Yu Gothic",sans-serif}.reader-feedback *{box-sizing:border-box}.reader-feedback-intro>p:first-child{margin:0 0 2rem;font:700 9px/1.5 Arial,sans-serif;letter-spacing:.16em}.reader-feedback h2{margin:0 0 2rem;font:400 clamp(2.8rem,5vw,5.8rem)/.9 Didot,"Bodoni 72","Times New Roman",serif;letter-spacing:-.055em}.reader-feedback-intro>p:last-child{max-width:30rem;font:13px/2 "Yu Mincho","Hiragino Mincho ProN",serif}.feedback-letter{display:inline-block;margin-top:1.4rem;padding:.8rem 1rem;border:1px solid;color:inherit;text-decoration:none;font:700 9px Arial,sans-serif;letter-spacing:.12em}.feedback-letter-note{display:block;margin-top:.6rem;font:9px/1.7 Arial,sans-serif;opacity:.66}.reader-feedback form{display:grid;gap:1.5rem}.feedback-rating{margin:0;padding:0;border:0}.feedback-rating legend{margin-bottom:.7rem;font:700 9px/1.5 Arial,sans-serif;letter-spacing:.12em}.feedback-rating>div{min-height:105px;padding:1rem 1.4rem;display:flex;align-items:center;gap:.18rem;border:1px solid var(--feedback-line)}.feedback-rating [data-rating]{padding:.15rem;border:0;background:transparent;color:inherit;font:1.85rem/1 serif;cursor:pointer}.feedback-rating [data-rating]:focus-visible{outline:2px solid;outline-offset:3px}.feedback-rating-clear{margin-left:auto;padding:.5rem;border:0;border-bottom:1px solid;background:transparent;color:inherit;font:9px Arial,sans-serif;cursor:pointer}.reader-feedback label>span{display:block;margin-bottom:.7rem;font:700 9px/1.5 Arial,sans-serif;letter-spacing:.12em}.feedback-email input{width:100%;min-height:48px;padding:.8rem 1rem;border:1px solid var(--feedback-line);border-radius:0;background:rgba(255,255,255,.32);color:inherit;font:14px Arial,sans-serif}.feedback-reply-optin{display:flex;gap:.7rem;align-items:flex-start;font:11px/1.7 "Yu Mincho","Hiragino Mincho ProN",serif}.feedback-reply-optin input{margin-top:.3rem}.feedback-reply-note{margin:-.8rem 0 0;font:9px/1.7 Arial,sans-serif;opacity:.66}.reader-feedback textarea{width:100%;resize:vertical;min-height:145px;padding:1rem;border:1px solid var(--feedback-line);border-radius:0;background:rgba(255,255,255,.32);color:inherit;font:14px/1.9 "Yu Mincho","Hiragino Mincho ProN",serif}.feedback-actions{display:grid;grid-template-columns:auto 1fr;gap:1rem;align-items:center}.feedback-actions>button{padding:1rem 1.3rem;border:0;background:#25231f;color:#f4f0e7;font:700 9px Arial,sans-serif;letter-spacing:.13em;cursor:pointer}.feedback-actions small{font:9px/1.7 Arial,sans-serif;opacity:.66}.feedback-status{min-height:1.7em;margin:0;font:11px/1.7 "Yu Mincho","Hiragino Mincho ProN",serif}.feedback-status a{border-bottom:1px solid}.feedback-honeypot{position:absolute!important;left:-10000px!important;width:1px!important;height:1px!important;opacity:0!important}@media(max-width:760px){.reader-feedback{grid-template-columns:1fr}.feedback-actions{grid-template-columns:1fr}.feedback-actions>button{width:100%}}</style><section class="reader-feedback" data-reader-feedback data-article="${escape(file)}" data-title="${escape(title)}" aria-labelledby="feedback-${escape(file).replace(/[^a-z0-9]+/gi,'-')}"><div class="reader-feedback-intro"><p>LEAVE A SMALL TRACE / 小さな足跡を残す 【任意】</p><h2 id="feedback-${escape(file).replace(/[^a-z0-9]+/gi,'-')}">この記事は、<br>心に残りましたか。</h2><p>回答はすべて任意です。☆だけ、短い感想だけ、次に読みたいテーマだけでも。いただいた声は公開せず、次の編集と展示づくりに活かします。</p><a class="feedback-letter" href="https://holos88.substack.com/subscribe" rel="external">無料レターを受け取る ↗</a><small class="feedback-letter-note">ニュースレター登録はSubstackで行います。下の感想フォームとは別です。</small></div><form><fieldset class="feedback-rating"><legend>この窓は、いくつ星でしたか。【任意】</legend><div role="radiogroup" aria-label="記事の星評価"><button type="button" role="radio" aria-checked="false" data-rating="1" aria-label="星1つ">☆</button><button type="button" role="radio" aria-checked="false" data-rating="2" aria-label="星2つ">☆</button><button type="button" role="radio" aria-checked="false" data-rating="3" aria-label="星3つ">☆</button><button type="button" role="radio" aria-checked="false" data-rating="4" aria-label="星4つ">☆</button><button type="button" role="radio" aria-checked="false" data-rating="5" aria-label="星5つ">☆</button><button class="feedback-rating-clear" type="button">選択を外す</button></div></fieldset><label><span>ひとこと、感想を残す【任意】</span><textarea name="comment" maxlength="800" rows="5" placeholder="よかったところ、心に残ったこと、少し違うと感じたことなど。"></textarea></label><label><span>次に、もっと読みたいテーマ【任意】</span><textarea name="request" maxlength="300" rows="2" placeholder="人物、時代、身体、社会のこと。気になる言葉だけでも。"></textarea></label><label class="feedback-email"><span>受領メールの送り先【任意】</span><input type="email" name="email" maxlength="254" autocomplete="email" inputmode="email" placeholder="you@example.com"></label><label class="feedback-reply-optin"><input type="checkbox" name="replyRequested" value="yes"><span>この感想への短い受領メールを希望する【任意】</span></label><p class="feedback-reply-note">感想への受領メール専用です。ニュースレター購読には登録されません。</p><input class="feedback-honeypot" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><div class="feedback-actions"><button type="submit">編集部へ送る ↗</button><small>名前・メールアドレスは不要です。送信しない入力内容は、この端末にだけ保存されます。</small></div><p class="feedback-status" role="status" aria-live="polite"></p></form></section><script src="/prototype/feedback.js" defer></script>`;
const insertFeedback=(document,block)=>{
  const anchors=['<section class="reading-trail"','<section class="next"','<nav class="article-taxonomy"','<section class="michikusa"','</main>','</body>'];
  const positions=anchors.map(anchor=>({anchor,index:document.indexOf(anchor)})).filter(item=>item.index>=0).sort((a,b)=>a.index-b.index);
  return positions.length?document.slice(0,positions[0].index)+block+document.slice(positions[0].index):document+block;
};
const addArticleReturnNav=document=>{
  if(document.includes('class="article-return-nav"'))return document;
  const nav=`<nav class="article-return-nav" id="article-top" aria-label="記事の移動"><a href="#article-top">↑ ARTICLE TOP</a><a href="/">⌂ HOME</a></nav><style>.article-return-nav{position:fixed;z-index:350;left:1rem;bottom:1rem;display:flex;background:rgba(244,241,233,.94);color:#171714;border:1px solid rgba(23,23,20,.45);box-shadow:0 5px 22px rgba(0,0,0,.12);backdrop-filter:blur(8px)}.article-return-nav a{display:block;padding:.72rem .85rem;color:inherit!important;text-decoration:none!important;font:700 8px/1 Arial,sans-serif;letter-spacing:.12em}.article-return-nav a+a{border-left:1px solid rgba(23,23,20,.35)}.article-return-nav a:hover,.article-return-nav a:focus-visible{background:#171714;color:#f4f1e9!important}@media(max-width:760px){.article-return-nav{left:.65rem;bottom:.65rem}.article-return-nav a{min-height:42px;display:flex;align-items:center}}</style>`;
  return document.replace(/<body([^>]*)>/i,`<body$1>${nav}`);
};
const upgradeTrailAccount=document=>{
  if(!document.includes('class="trail-account"')||document.includes('class="trail-account-action"'))return document;
  const block=`<aside class="trail-account"><p>TAKE YOUR HOLOS WITH YOU / HOLOS LETTER</p><h3>この足跡を、あなたのものに。</h3><p>新しい窓や展示、季節のレターをメールでお届けします。読んだ窓と残した星は、現在この端末の中に保存されます。将来のMY HOLOSでは、別の端末からも同じ足跡を辿れるように準備しています。</p><div class="trail-account-action"><a href="https://holos88.substack.com/subscribe" rel="external">無料レターを受け取る <span>↗</span></a></div><small>登録はSubstackで行います。MY HOLOSの足跡同期機能は準備中です。</small></aside>`;
  return document.replace(/<aside class="trail-account">[\s\S]*?<\/aside>/,block);
};
for(const file of await readdir(articleDirectory)){
  if(!file.endsWith('.html'))continue;
  const target=new URL(file,articleDirectory);
  if(!approvedArticles.has(file)){await rm(target,{force:true});continue;}
  let article=await readFile(target,'utf8');
  article=article.replace(/<p class="preview-label">[^<]*<\/p>/g,'');
  if(taxonomy[file]&&!article.includes('class="article-taxonomy"')){
    const block=taxonomyBlock(file,taxonomy[file]);
    article=article.includes('<section class="michikusa"')?article.replace('<section class="michikusa"',block+'<section class="michikusa"'):article.replace('</main>',block+'</main>');
  }
  if(!article.includes('data-reader-feedback')){
    const title=editorialStatus.articles.find(item=>item.file===file)?.title||file;
    const block=feedbackBlock(file,title);
    article=insertFeedback(article,block);
  }
  article=upgradeTrailAccount(article);
  article=addArticleReturnNav(article);
  await writeFile(target,article);
}
const unpublished=editorialStatus.articles.filter(article=>article.file.endsWith('.html')&&!article.file.startsWith('pages/')&&!approvedArticles.has(article.file)).map(article=>article.file);
const scrubLinks=html=>{
  for(const file of unpublished){
    const safe=file.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    html=html.replace(new RegExp(`<a\\b(?=[^>]*href="(?:/prototype/articles/|\\.\\./articles/)${safe}(?:[?#][^"]*)?")[^>]*>[\\s\\S]*?<\\/a>`,'g'),'');
    html=html.replace(new RegExp(`\\{[^{}]*href:'(?:/prototype/articles/|\\.\\./articles/)${safe}(?:[?#][^']*)?'[^{}]*\\},?`,'g'),'');
  }
  return html;
};
const scrubDirectory=async directory=>{
  for(const entry of await readdir(directory,{withFileTypes:true})){
    const target=new URL(entry.name+(entry.isDirectory()?'/':''),directory);
    if(entry.isDirectory()){await scrubDirectory(target);continue;}
    if(!entry.name.endsWith('.html'))continue;
    const html=await readFile(target,'utf8');
    await writeFile(target,scrubLinks(html));
  }
};
await scrubDirectory(new URL('./dist/prototype/',import.meta.url));
await scrubDirectory(new URL('./dist/legacy/',import.meta.url));
for(const entry of await readdir(new URL('./dist/',import.meta.url))){
  if(/^index \d+\.html$/.test(entry))await rm(new URL('./dist/'+entry,import.meta.url),{force:true});
}
const publicArticles=editorialStatus.articles.filter(article=>['approved','published'].includes(article.stage)&&taxonomy[article.file]);
const articleRoute=file=>file.startsWith('pages/')?'/prototype/'+file.split('/').pop():'/prototype/articles/'+file;
const latestPublicArticle=[...publicArticles].filter(article=>!/(subscriber|preview)/.test(article.file)).sort((a,b)=>String(b.updated||'').localeCompare(String(a.updated||'')))[0];
if(latestPublicArticle){
  const latestTarget=new URL(latestPublicArticle.file.startsWith('pages/')?latestPublicArticle.file.split('/').pop():latestPublicArticle.file,prototypeTarget);
  let latestDocument='';try{latestDocument=await readFile(latestTarget,'utf8')}catch{}
  const description=(latestDocument.match(/<meta\s+name="description"\s+content="([^"]*)"/i)||[])[1]||'公開中の記事';
  const imageMatch=latestDocument.match(/<img[^>]+src="([^"]+)"[^>]*alt="([^"]*)"/i)||latestDocument.match(/<img[^>]+alt="([^"]*)"[^>]+src="([^"]+)"/i);
  let image='/assets/survivor-tree.jpg',alt='HOLOS 88の公開記事';
  if(imageMatch){if(imageMatch[1].startsWith('/')){image=imageMatch[1];alt=imageMatch[2]||alt}else{alt=imageMatch[1]||alt;image=imageMatch[2]||image}}
  const date=latestPublicArticle.updated?new Date(latestPublicArticle.updated).toISOString().slice(0,10):'';
  const block=`<aside class="museum-latest-window" data-latest-museum-window><p>LATEST PUBLIC WINDOW</p><div><img src="${escape(image)}" alt="${escape(alt)}"><span><strong>${escape(latestPublicArticle.title)}</strong><small>${escape(date)}${date?' · ':''}${escape(description)}</small></span></div><a href="${articleRoute(latestPublicArticle.file)}">READ STORY <span>↗</span></a></aside>`;
  const homeTarget=new URL('index.html',prototypeTarget);let homeDocument=await readFile(homeTarget,'utf8');homeDocument=homeDocument.replace(/<aside class="museum-latest-window" data-latest-museum-window>.*?<\/aside>/s,block);await writeFile(homeTarget,homeDocument);
}
// Publication scrubbing can remove unpublished feature slides. Reconcile the
// remaining controls with what readers can actually open in the public build.
{
  const homeTarget=new URL('index.html',prototypeTarget);
  let homeDocument=await readFile(homeTarget,'utf8');
  const featureSlides=[...homeDocument.matchAll(/<a class="feature-slide(?: is-active)?" data-feature-slide[^>]*href="([^"]+)"[\s\S]*?<\/a>/g)];
  if(featureSlides.length){
    let seen=false;
    homeDocument=homeDocument.replace(/<a class="feature-slide(?: is-active)?" data-feature-slide aria-hidden="(?:true|false)"/g,match=>{
      const active=!seen;seen=true;
      return `<a class="feature-slide${active?' is-active':''}" data-feature-slide aria-hidden="${active?'false':'true'}"`;
    });
    homeDocument=homeDocument.replace(/(<span data-feature-current>)\d+(<\/span>\s*\/\s*)\d+/,`$101$2${String(featureSlides.length).padStart(2,'0')}`);
    if(featureSlides.length===1)homeDocument=homeDocument.replace(/<div><button type="button" data-feature-prev[\s\S]*?<\/div>/,'');
    if(!/<a data-feature-enter\b/.test(homeDocument)){
      homeDocument=homeDocument.replace(/(<div class="feature-controls">[\s\S]*?<p>[\s\S]*?<\/p>)/,`$1<a data-feature-enter href="${featureSlides[0][1]}">ENTER THE FEATURE ↗</a>`);
    } else {
      homeDocument=homeDocument.replace(/(<a data-feature-enter href=")[^"]+("[^>]*>)/,`$1${featureSlides[0][1]}$2`);
    }
  }
  await writeFile(homeTarget,homeDocument);
}
const worldsHtml=Object.entries(worldLabels).map(([world,label],index)=>{
  const items=publicArticles.filter(article=>taxonomy[article.file].worlds.includes(world));
  return `<section class="world" id="world-${world}"><header><p>${String(index+1).padStart(2,'0')} / WORLD</p><h2>${label.split(' / ')[0]}</h2><span>${label.split(' / ')[1]} · ${items.length} WINDOWS</span></header><div class="world-grid">${items.map(article=>{const data=taxonomy[article.file];return `<a class="world-card" data-fields="${data.fields.join(' ')}" href="${articleRoute(article.file)}"><small>${data.fields.map(field=>fieldLabels[field]||field).join(' · ')}</small><strong>${escape(article.title)}</strong><em>${data.tags.map(tag=>'#'+escape(tag)).join(' ')}</em><span>OPEN WINDOW ↗</span></a>`}).join('')}</div></section>`;
}).join('');
const fieldNav='<button type="button" data-field="all" aria-pressed="true">すべて</button>'+Object.entries(fieldLabels).map(([id,label])=>`<button id="field-${id}" type="button" data-field="${id}" aria-pressed="false">${label}</button>`).join('');
const worldsPage=`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>WORLDS TO ENTER — HOLOS 88</title><meta name="description" content="HOLOS 88の公開記事を、世界・分野・小さなテーマから辿る入口。"><link rel="stylesheet" href="/prototype/prototype.css"><style>body{background:#ece7dc}.worlds-hero{min-height:70vh;padding:8vh 3vw;border-bottom:1px solid;display:grid;grid-template-columns:.7fr 1.3fr;align-items:end}.worlds-hero h1{margin:0;font:400 clamp(5rem,14vw,15rem)/.72 var(--serif);letter-spacing:-.075em}.worlds-hero p{max-width:35rem;font:1rem/2 var(--jp)}.field-nav{padding:2rem 3vw;display:flex;flex-wrap:wrap;gap:.55rem;border-bottom:1px solid}.field-nav button{padding:.65rem;border:1px solid;background:transparent;font:9px var(--sans);letter-spacing:.1em}.field-nav button[aria-pressed="true"]{background:#171714;color:#fff}.world{padding:7rem 3vw;border-bottom:1px solid;scroll-margin-top:1rem}.world header{display:grid;grid-template-columns:.35fr 1.3fr .65fr;align-items:end}.world h2{margin:0;font:400 clamp(4rem,10vw,10rem)/.75 var(--serif);letter-spacing:-.065em}.world header p,.world header span{font:9px var(--sans);letter-spacing:.13em}.world-grid{display:grid;grid-template-columns:repeat(3,1fr);margin-top:3rem;border-top:1px solid;border-left:1px solid}.world-card{min-height:310px;padding:1.35rem;border-right:1px solid;border-bottom:1px solid;display:flex;flex-direction:column}.world-card[hidden]{display:none}.world-card small{font:8px/1.6 var(--sans);letter-spacing:.1em}.world-card strong{margin:auto 0 1.2rem;font:1.45rem/1.45 var(--jp)}.world-card em{font:9px/1.8 var(--sans);font-style:normal;color:#6d3e43}.world-card span{margin-top:1.5rem;font:8px var(--sans);letter-spacing:.12em}@media(max-width:760px){.worlds-hero,.world header{grid-template-columns:1fr}.worlds-hero{gap:2rem}.world-grid{grid-template-columns:1fr}.world{padding:5rem 1rem}.world header span{margin-top:1rem}}</style></head><body><header class="site-head"><a class="wordmark" href="/prototype/index.html"><span>HOLOS</span><sup>88</sup></a><nav><a href="/prototype/index.html#read">READ</a><a href="/prototype/index.html#museum">MUSEUM</a></nav><a class="close-page" href="/prototype/index.html#categories-title">CLOSE ×</a></header><main><section class="worlds-hero" id="relationships"><div><p class="eyebrow">EXPLORE BY RELATIONSHIP</p><h1>WORLDS<br>TO ENTER</h1></div><p>大きな世界から、分野へ。分野から、小さなテーマへ。ひとつの記事を読み終えたら、同じ棚に戻らず、隣の世界へ歩いてみてください。</p></section><nav class="field-nav" aria-label="中分類から探す">${fieldNav}</nav>${worldsHtml}</main><script>(()=>{const buttons=[...document.querySelectorAll('[data-field]')],cards=[...document.querySelectorAll('.world-card')];buttons.forEach(button=>button.addEventListener('click',()=>{const field=button.dataset.field;buttons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));cards.forEach(card=>card.hidden=field!=='all'&&!card.dataset.fields.split(' ').includes(field));document.querySelectorAll('.world').forEach(world=>world.hidden=![...world.querySelectorAll('.world-card')].some(card=>!card.hidden))}))})();</script></body></html>`;
await writeFile(new URL('./dist/prototype/worlds.html',import.meta.url),worldsPage);
const readPublicCard=async article=>{
  const target=new URL(article.file.startsWith('pages/')?article.file.split('/').pop():`articles/${article.file}`,prototypeTarget);
  let document='';try{document=await readFile(target,'utf8')}catch{}
  const image=(document.match(/<img[^>]+src="([^"]+)"/i)||[])[1]||'';
  const description=(document.match(/<meta\s+name="description"\s+content="([^"]*)"/i)||[])[1]||'';
  // Title design for READING ROOMS cards: the article's own English display title and colours.
  const display=((document.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)||[])[1]||'').replace(/<br\s*\/?>/gi,' ').replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
  const accent=(document.match(/--format-accent:\s*(#[0-9a-f]{3,8})/i)||[])[1]||'';
  const tint=(document.match(/--format-tint:\s*(#[0-9a-f]{3,8})/i)||[])[1]||'';
  return {...article,href:articleRoute(article.file),image,description,display,accent,tint,hachico:/\bvoice-hachico\b/.test(document)};
};
const publicCards=await Promise.all(publicArticles.filter(article=>!/(subscriber|preview)/.test(article.file)).map(readPublicCard));
const approvedCards=await Promise.all(editorialStatus.articles.filter(article=>['approved','published'].includes(article.stage)&&article.file.endsWith('.html')&&!article.file.startsWith('pages/')&&!/(subscriber|preview)/.test(article.file)).map(readPublicCard));
const sheFiles=/before-a-plant|before-another|season-is-not|symbols-do-not|body-keeps|melancholy|season-beneath|she-creates/;
const watchFiles=/watch-the-now|five-percent|what-does-100-trillion|red-carpet|judge-who|alliance-or/;
const groups=[
  {id:'museum-essay',label:'ARTICLES / MUSEUM ESSAY',ja:'博物誌から考える',items:publicCards.filter(item=>!sheFiles.test(item.file)&&!watchFiles.test(item.file)&&!item.file.includes('archaeology-of-fear'))},
  {id:'features',label:'FEATURES',ja:'ひとつの主題を深く読む',items:publicCards.filter(item=>item.file.includes('archaeology-of-fear'))},
  {id:'watch-the-now',label:'WATCH THE NOW',ja:'現在を複数の窓から見る',items:publicCards.filter(item=>watchFiles.test(item.file))},
  {id:'she-creates',label:'SHE CREATES',ja:'身体と季節を読む',items:publicCards.filter(item=>sheFiles.test(item.file))}
];
{
  const newest=items=>[...items].sort((a,b)=>String(b.updated||'').localeCompare(String(a.updated||'')))[0];
  const extra=[['SHE CREATES',newest(publicCards.filter(item=>sheFiles.test(item.file)))],['HACHICO, HERE & THERE.',newest(approvedCards.filter(item=>item.hachico))]].filter(([,item])=>item);
  const cards=extra.map(([label,item])=>`<article class="stage-latest"><a href="${item.href}">${item.image?`<img src="${escape(item.image)}" alt="">`:''}<p class="mode">LATEST / ${label}</p><h3>${escape(item.title)}</h3><p>${label==='SHE CREATES'?'身体と季節を読む、最新の窓。':'あっちへ、こっちへ。暮らしから始まる最新の窓。'}</p><span>OPEN THIS WINDOW ↗</span></a></article>`).join('');
  const target=new URL('index.html',prototypeTarget);let home=await readFile(target,'utf8');
  home=home.replace(/(<article class="stage-michikusa">[\s\S]*?<\/article>)(\s*<\/div>\s*<nav class="reading-index")/,`$1${cards}$2`);
  await writeFile(target,home);
}
// Cover slides: each category slide shows the newest public article of that
// category. An article can name its slide with "cover" in editorial-status.json.
// WATCH THE NOW keeps its drawn figure and only gains the link. MICHIKUSA
// keeps its own horse picture and is not replaced (ECHO 2026-11-28).
{
  const byDate=(a,b)=>String(b.updated||'').localeCompare(String(a.updated||''));
  const isMichikusa=item=>item.series==='MICHIKUSA';
  const almanacFiles=/moon-to-stars|season-is-not|body-keeps|melancholy|season-beneath/;
  const auto={
    read:item=>!isMichikusa(item)&&!sheFiles.test(item.file)&&!watchFiles.test(item.file)&&!/archaeology-of-fear|consciousness/.test(item.file),
    feature:item=>/archaeology-of-fear|consciousness/.test(item.file),
    market:item=>/watch-the-now/.test(item.file),
    almanac:item=>almanacFiles.test(item.file)
  };
  const used=new Set();
  const target=new URL('index.html',prototypeTarget);let home=await readFile(target,'utf8');
  for(const [slot,test] of Object.entries(auto)){
    const needsImage=slot!=='market';
    const pick=publicCards.filter(item=>!/(subscriber|preview)/.test(item.file)&&!used.has(item.file)&&(!needsImage||item.image)&&(item.cover?item.cover===slot:test(item))).sort(byDate)[0];
    if(!pick)continue;used.add(pick.file);
    const source=await readFile(new URL(pick.file.startsWith('pages/')?pick.file.split('/').pop():`articles/${pick.file}`,prototypeTarget),'utf8').catch(()=>'');
    const alt=(source.match(new RegExp(`<img[^>]+src="${pick.image.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}"[^>]*alt="([^"]*)"`,'i'))||source.match(/<img[^>]+alt="([^"]*)"/i)||[])[1]||'';
    const issue=(pick.file.match(/(\d{4})-(\d{2})-(\d{2})/)||[]);
    const title=slot==='market'&&issue.length?`${Number(issue[2])}月${Number(issue[3])}日号`:String(pick.title||'').replace(/\s*—\s*HOLOS 88\s*$/,'').trim();
    const slide=new RegExp(`(<article class="category-slide portal-${slot}[^"]*"[^>]*>)([\\s\\S]*?)(<a href="[^"]*">[^<]*<span>↓</span></a></div>)`);
    home=home.replace(slide,(all,open,middle,button)=>{
      if(needsImage)middle=middle.replace(/(<figure[^>]*>)<img[^>]*>/,`$1<img src="${escape(pick.image)}" alt="${escape(alt)}">`);
      return `${open}${middle}<a class="cover-latest" href="${escape(pick.href)}"><small>NEW</small>${escape(title)} <span>↗</span></a>${button}`;
    });
  }
  await writeFile(target,home);
}
// READING ROOMS / READ (ECHO 2026-11-29): newest first, monthly archive, category shelves,
// and cards that show each article's title design instead of mixing pictures and cover shots.
const shelfOf=item=>{
  if(sheFiles.test(item.file))return 'she-creates';
  if(watchFiles.test(item.file))return 'watch-the-now';
  if(/archaeology-of-fear/.test(item.file))return 'feature';
  if(item.series==='MICHIKUSA')return 'michikusa';
  if(item.hachico||/horse-time/.test(item.file))return 'from-where-i-live';
  if(/moon-to-stars|duration/.test(item.file))return 'almanac';
  if(/apology-receipt|hegel-recognition|the-button-we-stopped|the-chair-that-became|the-rope-that-lets|who-is-feeding-whom|who-is-speaking|consciousness/.test(item.file))return 'team-holos';
  return 'museum-essay';
};
const shelves={
  'museum-essay':{label:'MUSEUM ESSAY',ja:'博物誌から考える',tint:'#ece4d6',accent:'#7f654d'},
  'feature':{label:'FEATURE',ja:'ひとつの主題を深く読む',tint:'#ead9d0',accent:'#984932'},
  'watch-the-now':{label:'WATCH THE NOW',ja:'現在を複数の窓から見る',tint:'#e8e6cf',accent:'#6b6514'},
  'almanac':{label:'ALMANAC OF LIFE',ja:'季節と暮らす',tint:'#dfe4e4',accent:'#3c5560'},
  'from-where-i-live':{label:'FROM WHERE I ☆ LIVE',ja:'hachicoのエッセイ',tint:'#e6e1d3',accent:'#5d5a3c'},
  'michikusa':{label:'MICHIKUSA',ja:'道草',tint:'#e8d8d5',accent:'#8a4b45'},
  'team-holos':{label:'TEAM HOLOS',ja:'こころと関係を読む',tint:'#dbe1ec',accent:'#2f4a8a'},
  'she-creates':{label:'SHE CREATES',ja:'身体と季節を読む',tint:'#e8dfe3',accent:'#72293e'}
};
const cleanTitle=item=>String(item.title||'').replace(/\s*—\s*HOLOS 88\s*$/,'').replace(/\s*—\s*SHE CREATES.*$/,'').trim();
const dot=item=>String(item.updated||'').slice(0,10).replace(/-/g,'.');
const readingItems=publicCards.filter(item=>!/(subscriber|preview)/.test(item.file)).map(item=>({...item,shelf:shelfOf(item)}))
  .sort((a,b)=>String(b.updated||'').localeCompare(String(a.updated||'')));
const listedItems=readingItems.filter(item=>item.shelf!=='she-creates');
const cardColors=item=>{const s=shelves[item.shelf||shelfOf(item)];return `--tc-tint:${item.tint||s.tint};--tc-accent:${item.accent||s.accent}`};
// WATCH THE NOW issues show their own newspaper masthead with the issue
// number and date instead of a photo (ECHO 2026-12-01).
const WTN_MONTHS=['','JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
const wtnIssue={};
for(const item of publicCards){
  const m=String(item.file).match(/watch-the-now-(\d{4})-(\d{2})-(\d{2})\.html$/);if(!m)continue;
  const src=await readFile(new URL(item.file.startsWith('pages/')?item.file.split('/').pop():`articles/${item.file}`,prototypeTarget),'utf8').catch(()=>'');
  const n=(src.match(/ISSUE (\d{3})/)||[])[1];
  wtnIssue[item.file]=`${n?`ISSUE ${n} · `:''}${Number(m[3])} ${WTN_MONTHS[Number(m[2])]} ${m[1]}`;
}
const wtnCover=item=>`<span class="wtn-cover" aria-hidden="true"><small>HOLOS 88 / WEEKEND OBSERVATION PAPER</small><b>WATCH<br>THE NOW</b><small class="wtn-date">${escape(wtnIssue[item.file])}</small></span>`;
const titleCover=item=>wtnIssue[item.file]?wtnCover(item):`<span class="tc-cover" style="${cardColors(item)}" aria-hidden="true"><span class="tc-band"></span><b>${escape(item.display||cleanTitle(item))}</b></span>`;
const titleCards=items=>`<div class="title-index">${items.map(item=>`<a href="${item.href}">${titleCover(item)}<small>${escape(shelves[item.shelf||shelfOf(item)].label)} · ${escape(dot(item))}</small><strong>${escape(cleanTitle(item))}</strong><em>OPEN WINDOW ↗</em></a>`).join('')}</div>`;
const indexCards=items=>titleCards(items)+`<ol class="text-index">${items.map((item,index)=>`<li><span>${String(index+1).padStart(2,'0')}</span><a href="${item.href}">${escape(cleanTitle(item))}</a><time>${escape(String(item.updated||'').slice(0,10))}</time></li>`).join('')}</ol>`;
const latestDay=String(listedItems[0]?.updated||'').slice(0,10);
const pictureOrCover=item=>wtnIssue[item.file]?wtnCover(item):item.image?`<img src="${escape(item.image)}" alt="" loading="lazy">`:titleCover(item);
const newStrip=items=>{const [lead,...rest]=items;return `<div class="rn-grid"><a class="rn-lead" href="${lead.href}"><span class="rn-pic">${pictureOrCover(lead)}</span><span class="rn-meta"><i>NEW</i>${escape(dot(lead))} · ${escape(shelves[lead.shelf].label)}</span><strong>${escape(cleanTitle(lead))}</strong></a><div class="rn-side">${rest.slice(0,3).map(item=>`<a href="${item.href}"><span class="rn-pic">${pictureOrCover(item)}</span><span><span class="rn-meta">${String(item.updated||'').slice(0,10)===latestDay?'<i>NEW</i>':''}${escape(dot(item))} · ${escape(shelves[item.shelf].label)}</span><strong>${escape(cleanTitle(item))}</strong></span></a>`).join('')}</div></div>`};
const MONTHS=['','January','February','March','April','May','June','July','August','September','October','November','December'];
const archiveRow=item=>`<a class="ar-row" data-shelf="${item.shelf}" href="${item.href}"><time>${escape(dot(item).slice(5))}</time><small>${escape(shelves[item.shelf].label)}</small><strong>${escape(cleanTitle(item))}</strong></a>`;
const byMonth=(()=>{const groups={};listedItems.forEach(item=>{const m=String(item.updated||'').slice(0,7);(groups[m]=groups[m]||[]).push(item)});return Object.keys(groups).sort().reverse().map(m=>`<div class="ar-group"><h3>${MONTHS[Number(m.slice(5))]} ${m.slice(0,4)} <small>${groups[m].length} WINDOWS</small></h3>${groups[m].map(archiveRow).join('')}</div>`).join('')})();
const shelfOrder=['museum-essay','feature','watch-the-now','almanac','from-where-i-live','michikusa','team-holos'];
const byShelf=shelfOrder.map(id=>{const g=listedItems.filter(item=>item.shelf===id);return g.length?`<div class="ar-group" data-group="${id}"><h3>${escape(shelves[id].label)} <small>${g.length} WINDOWS</small></h3>${g.map(archiveRow).join('')}</div>`:''}).join('');
const archiveChips=`<button type="button" data-ar-shelf="all" aria-pressed="true">ALL<sup>${listedItems.length}</sup></button>`+shelfOrder.map(id=>`<button type="button" data-ar-shelf="${id}" aria-pressed="false">${escape(shelves[id].label)}<sup>${listedItems.filter(item=>item.shelf===id).length}</sup></button>`).join('');
const readingCss=`.wtn-cover{container-type:inline-size;display:flex;flex-direction:column;justify-content:center;gap:.7em;width:100%;height:100%;aspect-ratio:4/3;background:#e9dac5;color:#181814;padding:1rem;text-align:center;box-sizing:border-box}.wtn-cover small{display:block;font:max(8px,2.6cqw)/1.5 Arial,sans-serif;letter-spacing:.12em}.wtn-cover b{display:block;font:400 17cqw/.8 Georgia,'Times New Roman',serif;letter-spacing:-.06em;padding-bottom:.35em;border-bottom:5px double #181814}.wtn-cover .wtn-date{font-weight:700}.rn-pic .wtn-cover{aspect-ratio:auto}.title-index{display:grid;grid-template-columns:repeat(4,1fr);gap:0;margin-top:3rem;border-top:1px solid #111;border-left:1px solid #111}.title-index a{min-width:0;padding:1rem;background:#f7f4ec;border-right:1px solid #111;border-bottom:1px solid #111;display:flex;flex-direction:column;gap:.8rem}.tc-cover{position:relative;display:flex;align-items:flex-end;aspect-ratio:4/3;overflow:hidden;background:var(--tc-tint);padding:.9rem}.tc-band{position:absolute;inset:-20% 8% -20% 52%;background:var(--tc-accent);opacity:.14;transform:skewX(-18deg)}.tc-cover b{position:relative;font:400 clamp(1.35rem,2.3vw,2.2rem)/.86 var(--serif);letter-spacing:-.04em;color:var(--tc-accent);text-transform:uppercase;overflow-wrap:anywhere}.title-index small,.title-index em{font:8px var(--sans);letter-spacing:.12em;font-style:normal}.title-index strong{font:1.1rem/1.55 var(--jp);font-weight:400}.title-index em{margin-top:auto}.rn-grid{display:grid;grid-template-columns:1.35fr 1fr;gap:2rem;margin-top:2.4rem}.rn-grid a{color:inherit;text-decoration:none}.rn-lead{display:grid;gap:.9rem}.rn-lead .rn-pic{display:block;aspect-ratio:4/3;overflow:hidden;background:#e3ded2}.rn-lead .rn-pic img{width:100%;height:100%;object-fit:cover;display:block}.rn-lead strong{font:400 clamp(1.4rem,2.6vw,2.2rem)/1.4 var(--jp)}.rn-side{display:grid;gap:1.1rem;align-content:start}.rn-side a{display:grid;grid-template-columns:7rem 1fr;gap:1rem;align-items:center;border-top:1px solid;padding-top:1.1rem}.rn-side .rn-pic{display:block;aspect-ratio:1;overflow:hidden;background:#e3ded2}.rn-side .rn-pic img{width:100%;height:100%;object-fit:cover;display:block}.rn-side .tc-cover,.rn-lead .tc-cover{height:100%;aspect-ratio:auto}.rn-side .tc-cover b{font-size:1rem}.rn-side strong{display:block;margin-top:.35rem;font:1rem/1.5 var(--jp);font-weight:400}.rn-meta{display:flex;gap:.6rem;align-items:center;font:8px var(--sans);letter-spacing:.12em}.rn-meta i{font-style:normal;background:#ca3c27;color:#fff;padding:.15rem .45rem}.ar-tabs{display:flex;border-bottom:1px solid;margin-top:2.4rem}.ar-tabs button,.ar-chips button{font:9px var(--sans);letter-spacing:.16em;background:none;border:0;color:#5b5a54;cursor:pointer;padding:.9rem 1rem .7rem}.ar-tabs button[aria-selected=true]{color:#11110f;box-shadow:inset 0 -3px #11110f}.ar-chips{display:flex;flex-wrap:wrap;gap:0 1.2rem;margin-top:1rem}.ar-chips button{padding:.5rem 0}.ar-chips button[aria-pressed=true]{color:#11110f;text-decoration:underline;text-underline-offset:5px}.ar-chips sup{font-size:7px;margin-left:2px}.ar-group h3{margin:2.6rem 0 .6rem;font:400 clamp(1.7rem,3vw,2.6rem)/1 var(--serif);letter-spacing:-.03em}.ar-group h3 small{font:8px var(--sans);letter-spacing:.14em;margin-left:.8rem}.ar-row{display:grid;grid-template-columns:4rem 11rem 1fr;gap:1rem;align-items:baseline;padding:.75rem 0;border-top:1px solid rgba(17,17,15,.25);color:inherit;text-decoration:none}.ar-row time{font:10px var(--sans);letter-spacing:.08em;font-variant-numeric:tabular-nums}.ar-row small{font:8px var(--sans);letter-spacing:.12em;color:#5b5a54}.ar-row strong{font:1rem/1.6 var(--jp);font-weight:400}.ar-row:hover strong{text-decoration:underline}@media(max-width:1100px){.title-index{grid-template-columns:repeat(3,1fr)}}@media(max-width:760px){.title-index{grid-template-columns:repeat(2,1fr)}.tc-cover b{font-size:1.15rem}.rn-grid{grid-template-columns:1fr}.rn-side a{grid-template-columns:5.5rem 1fr}.ar-row{grid-template-columns:3.2rem 1fr}.ar-row small{display:none}}`;
const archiveScript=`<script>addEventListener('DOMContentLoaded',()=>{const root=document.getElementById('archive');if(!root)return;let view='month',shelf='all';const views={month:root.querySelector('[data-ar-view=month]'),shelf:root.querySelector('[data-ar-view=shelf]')};const draw=()=>{Object.entries(views).forEach(([k,el])=>{el.hidden=k!==view});root.querySelectorAll('.ar-row').forEach(r=>{r.hidden=shelf!=='all'&&r.dataset.shelf!==shelf});root.querySelectorAll('.ar-group').forEach(g=>{g.hidden=![...g.querySelectorAll('.ar-row')].some(r=>!r.hidden)});root.querySelectorAll('[data-ar-tab]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.arTab===view)));root.querySelectorAll('[data-ar-shelf]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.arShelf===shelf)))};root.addEventListener('click',e=>{const t=e.target.closest('[data-ar-tab]');const s=e.target.closest('[data-ar-shelf]');if(t)view=t.dataset.arTab;if(s)shelf=s.dataset.arShelf;if(t||s)draw()});draw()})</script>`;
const indexHead=(title,ja)=>`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title.replace(/<br>/g,' ')} — HOLOS 88</title><meta name="description" content="HOLOS 88の公開記事INDEX"><link rel="stylesheet" href="/prototype/prototype.css"><script defer>addEventListener('DOMContentLoaded',()=>{const load=e=>{const f=e.target;if(f.dataset.coverSrc&&!f.src)f.src=f.dataset.coverSrc};const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){load({target:e.target});io.unobserve(e.target)}}),{rootMargin:'300px'});document.querySelectorAll('iframe[data-cover-src]').forEach(f=>io.observe(f))})</script><style>.library-page{background:#eeeae1}.library-head{min-height:58vh;padding:9vh 3vw 4rem;display:grid;grid-template-columns:.45fr 1.55fr;align-items:end;border-bottom:1px solid}.library-head h1{margin:0;font:400 clamp(4.5rem,13vw,14rem)/.72 var(--serif);letter-spacing:-.075em}.library-head p{font:1rem/2 var(--jp)}.library-nav{position:sticky;top:0;z-index:4;display:flex;flex-wrap:wrap;background:#eeeae1;border-bottom:1px solid}.library-nav a{padding:1rem;border-right:1px solid;font:8px var(--sans);letter-spacing:.12em}.library-section{padding:7rem 3vw;border-bottom:1px solid;scroll-margin-top:4rem}.library-section header{display:grid;grid-template-columns:.4fr 1.1fr .5fr;align-items:end}.library-section h2{margin:0;font:400 clamp(3rem,8vw,9rem)/.78 var(--serif);letter-spacing:-.06em}.visual-index{display:grid;grid-template-columns:repeat(4,1fr);gap:1px;margin-top:3rem;background:#111;border:1px solid}.visual-index a{min-width:0;min-height:380px;padding:1rem;overflow:hidden;background:#f7f4ec;display:flex;flex-direction:column}.article-cover-window{position:relative;display:block;width:100%;min-width:0;height:210px;overflow:hidden;background:#f7f4ec;border-bottom:1px solid}.article-cover-window img{width:100%;height:100%;object-fit:cover}.article-cover-window iframe{position:absolute;inset:0 auto auto 0;width:1440px;height:900px;border:0;transform:scale(.19);transform-origin:0 0;pointer-events:none}.visual-index img{filter:grayscale(.18)}.visual-index small,.visual-index em{margin-top:1rem;font:8px var(--sans);letter-spacing:.1em}.visual-index strong{margin:auto 0;font:1.25rem/1.5 var(--jp)}.visual-index em{font-style:normal}.text-index{list-style:none;margin:2rem 0 0;padding:0;border-top:1px solid}.text-index li{display:grid;grid-template-columns:3rem 1fr 8rem;gap:1rem;padding:.8rem 0;border-bottom:1px solid}.text-index span,.text-index time{font:8px var(--sans);letter-spacing:.1em}.text-index a{font:12px var(--jp)}@media(max-width:760px){.library-head,.library-section header{grid-template-columns:1fr}.library-head{gap:2rem;padding-inline:1rem}.library-section{padding:5rem 1rem}.visual-index{grid-template-columns:repeat(2,1fr)}.visual-index a{min-height:300px}.article-cover-window{height:145px}.article-cover-window iframe{transform:scale(.125)}.text-index li{grid-template-columns:2rem 1fr}.text-index time{grid-column:2}.library-nav{top:58px;overflow-x:auto;flex-wrap:nowrap}.library-nav a{white-space:nowrap}}${readingCss}</style></head><body class="library-page"><header class="site-head"><a class="wordmark" href="/prototype/index.html"><span>HOLOS</span><sup>88</sup></a><nav><a href="/prototype/index.html#read">READ</a><a href="/prototype/index.html#museum">COLLECTION</a></nav><a href="/prototype/index.html">CLOSE ×</a></header><main><section class="library-head"><div><p class="eyebrow">MUSEUM INDEX / PUBLISHED WINDOWS</p><h1>${title}</h1></div><p>${ja}</p></section>`;
const categoriesPage=indexHead('READING<br>ROOMS','公開中の記事を、新しい順に、月ごとに、カテゴリーごとに探せます。')+`<nav class="library-nav"><a href="#new">NEW</a><a href="#archive">ARCHIVE</a>${shelfOrder.map(id=>`<a href="#${id}">${escape(shelves[id].label)}</a>`).join('')}<a href="#she-creates">SHE CREATES</a></nav>`+`<section class="library-section" id="new"><header><small>READ · NEW WINDOWS</small><h2>NEW</h2><p>新しく開いた窓から。</p></header>${newStrip(listedItems)}</section>`+`<section class="library-section" id="archive"><header><small>READ · ALL WINDOWS</small><h2>ARCHIVE</h2><p>これまでの窓を、月ごとに、棚ごとに。 · ${listedItems.length} WINDOWS</p></header><div class="ar-tabs" role="tablist" aria-label="並べ方"><button type="button" role="tab" data-ar-tab="month" aria-selected="true">BY MONTH</button><button type="button" role="tab" data-ar-tab="shelf" aria-selected="false">BY CATEGORY</button></div><div class="ar-chips" role="group" aria-label="カテゴリーで絞り込む">${archiveChips}</div><div data-ar-view="month">${byMonth}</div><div data-ar-view="shelf" hidden>${byShelf}</div></section>`+[...shelfOrder,'she-creates'].map((id,index)=>{const items=readingItems.filter(item=>item.shelf===id);return items.length?`<section class="library-section" id="${id}"><header><small>${String(index+1).padStart(2,'0')} / CATEGORY</small><h2>${escape(shelves[id].label)}</h2><p>${shelves[id].ja} · ${items.length} WINDOWS</p></header>${titleCards(items)}</section>`:''}).join('')+`</main>${archiveScript}</body></html>`;
await writeFile(new URL('./dist/prototype/categories.html',import.meta.url),categoriesPage);
{
  const target=new URL('index.html',prototypeTarget);let home=await readFile(target,'utf8');
  const strip=`<section class="read-new" id="new" aria-labelledby="read-new-title"><style>${readingCss}.read-new{padding:0 0 3.2rem;border-bottom:1px solid;margin-bottom:3rem}.read-new header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:end;gap:1rem}.read-new h3{margin:0;font:400 clamp(3rem,7vw,6rem)/.8 var(--serif);letter-spacing:-.05em}.read-new header p{margin:0;font:1rem/1.8 var(--jp)}.read-new-more{display:inline-block;margin-top:2rem;background:#d8e71b;color:#11110f;border:1px solid #11110f;padding:.9rem 1.2rem;font:9px var(--sans);letter-spacing:.16em;text-decoration:none}</style><header><div><p class="eyebrow">READ · NEW WINDOWS</p><h3 id="read-new-title">New</h3></div><p>新しく開いた窓から。</p></header>${newStrip(listedItems)}<a class="read-new-more" href="/prototype/categories.html#archive">ARCHIVE — BY MONTH / BY CATEGORY ↗</a></section>`;
  home=home.replace(/(<section class="edition front-layer" id="read"[^>]*>\s*<div class="section-head">[\s\S]*?<\/div>\s*<\/div>)/,`$1${strip}`);
  if(!home.includes('id="read-new-title"'))throw new Error('READ NEW strip was not placed');
  await writeFile(target,home);
}
const featureItems=groups.find(group=>group.id==='features').items;
await writeFile(new URL('./dist/prototype/features.html',import.meta.url),indexHead('FEATURES','公開中の特集だけを収録します。未公開の企画は表示しません。')+`<section class="library-section" id="current"><header><small>01 / CURRENT</small><h2>CURRENT FEATURES</h2><p>${featureItems.length} EXHIBITION</p></header>${indexCards(featureItems)}</section></main></body></html>`);
const michikusaItems=publicCards.filter(item=>!item.file.startsWith('pages/')).slice(0,24);
await writeFile(new URL('./dist/prototype/michikusa.html',import.meta.url),indexHead('MICHIKUSA','ひとつの記事の隣にある、別の問いへ。公開中の横道だけを並べています。')+`<section class="library-section" id="all-paths"><header><small>01 / SIDE PATHS</small><h2>ALL PATHS</h2><p>${michikusaItems.length} WINDOWS</p></header>${indexCards(michikusaItems)}</section></main></body></html>`);
const hachicoItems=approvedCards.filter(item=>item.hachico);
await writeFile(new URL('./dist/prototype/hachico.html',import.meta.url),indexHead('HACHICO, HERE &amp; THERE.','あっちへ、こっちへ。暮らしから始まるhachicoの公開エッセイ。')+`<section class="library-section" id="hachico"><header><small>01 / HACHICO</small><h2>HERE &amp; THERE.</h2><p>${hachicoItems.length} WINDOWS</p></header>${indexCards(hachicoItems)}</section></main></body></html>`);
// Keep editorial tooling and unfinished standalone previews out of the public artifact.
const publicStandalone=new Set([
  'thinking-box.html','thinking-cards.css','thinking-cards.js','home-refinement-02.js',
  'index.html','worlds.html','categories.html','features.html','michikusa.html','hachico.html','collection.html','contact.html','privacy.html','terms.html','legal-commercial.html',
  'watch-the-now-2026-09-26.html',
  'prototype.css','approved-five.css','legal.css','reading-trail.js','feedback.js','site-search.js','collection-filter.js','editorial-status.json',
  ...[...approvedArticles].filter(file=>file.startsWith('pages/')).map(file=>file.split('/').pop())
]);
for(const entry of await readdir(prototypeTarget,{withFileTypes:true})){
  if(entry.isFile()&&!publicStandalone.has(entry.name))await rm(new URL(entry.name,prototypeTarget),{force:true});
}
await rm(new URL('./dist/prototype/life-specimen/',import.meta.url),{recursive:true,force:true});
await rm(new URL('./dist/prototype/time-atlas/',import.meta.url),{recursive:true,force:true});
for(const article of editorialStatus.articles.filter(item=>['approved','published'].includes(item.stage)&&item.file.startsWith('pages/'))){
  const file=article.file.split('/').pop(),target=new URL(file,prototypeTarget);
  let document=await readFile(target,'utf8');
  if(!document.includes('data-reader-feedback')){
    const block=feedbackBlock(article.file,article.title);
    document=insertFeedback(document,block);
  }
  document=upgradeTrailAccount(document);
  document=addArticleReturnNav(document);
  await writeFile(target,document);
}

const siteOrigin='https://holos88.com';
const addPublicMeta=(document,urlPath)=>{
  const canonical=siteOrigin+urlPath;
  let output=document.replace(/<meta name="robots" content="[^"]*">/g,'');
  const title=escape(output.match(/<title>([\s\S]*?)<\/title>/i)?.[1]?.replace(/\s+/g,' ').trim()||'HOLOS 88 — A MUSEUM OF RELATIONSHIPS');
  const description=escape(output.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1]||'読む。収蔵する。関係を辿る。HOLOS 88は、世界を急いで通り過ぎないためのデジタル・ミュージアムです。');
  const image=`${siteOrigin}/assets/social/holos88-og.png`;
  const type=urlPath.includes('/articles/')?'article':'website';
  const tags=[];
  if(!output.includes('rel="canonical"'))tags.push(`<link rel="canonical" href="${canonical}">`);
  if(!output.includes('rel="icon"'))tags.push('<link rel="icon" href="/assets/social/favicon.png" type="image/png">');
  if(!output.includes('rel="apple-touch-icon"'))tags.push('<link rel="apple-touch-icon" href="/assets/social/apple-touch-icon.png">');
  if(!output.includes('rel="manifest"'))tags.push('<link rel="manifest" href="/site.webmanifest">');
  if(!output.includes('property="og:title"'))tags.push(`<meta property="og:title" content="${title}">`);
  if(!output.includes('property="og:description"'))tags.push(`<meta property="og:description" content="${description}">`);
  if(!output.includes('property="og:url"'))tags.push(`<meta property="og:url" content="${canonical}">`);
  if(!output.includes('property="og:site_name"'))tags.push('<meta property="og:site_name" content="HOLOS 88">');
  if(!output.includes('property="og:type"'))tags.push(`<meta property="og:type" content="${type}">`);
  if(!output.includes('property="og:image"'))tags.push(`<meta property="og:image" content="${image}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="HOLOS 88 — A Museum of Relationships">`);
  if(!output.includes('name="twitter:card"'))tags.push('<meta name="twitter:card" content="summary_large_image">');
  if(!output.includes('name="twitter:title"'))tags.push(`<meta name="twitter:title" content="${title}">`);
  if(!output.includes('name="twitter:description"'))tags.push(`<meta name="twitter:description" content="${description}">`);
  if(!output.includes('name="twitter:image"'))tags.push(`<meta name="twitter:image" content="${image}">`);
  if(tags.length)output=output.replace('</head>',tags.join('')+'</head>');
  return output;
};
const publicHtml=[];
const decoratePublicHtml=async(directory,pathPrefix)=>{
  for(const entry of await readdir(directory,{withFileTypes:true})){
    const path=pathPrefix+entry.name;
    const target=new URL(entry.name+(entry.isDirectory()?'/':''),directory);
    if(entry.isDirectory()){await decoratePublicHtml(target,path+'/');continue;}
    if(!entry.name.endsWith('.html'))continue;
    let document=await readFile(target,'utf8');
    document=document.replaceAll('/prototype/index.html#atlas','/prototype/worlds.html');
    document=document.replaceAll('../index.html#atlas','/prototype/index.html');
    document=addPublicMeta(document,path);
    await writeFile(target,document);
    publicHtml.push(path);
  }
};
const englishTarget=new URL('./dist/en/',import.meta.url);
await rm(englishTarget,{recursive:true,force:true});
await cp(new URL('./prototype/reconstruction-01/en/',import.meta.url),englishTarget,{recursive:true,force:true});
await rm(new URL('./dist/prototype/en/',import.meta.url),{recursive:true,force:true});
await decoratePublicHtml(prototypeTarget,'/prototype/');
await decoratePublicHtml(englishTarget,'/en/');

const notFound=`<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ページが見つかりません — HOLOS 88</title><meta name="robots" content="noindex"><style>body{margin:0;background:#ece7dc;color:#171714;font-family:serif}.wrap{min-height:100vh;display:grid;place-content:center;padding:2rem}.code{font-size:clamp(6rem,24vw,18rem);line-height:.7;letter-spacing:-.08em}.copy{max-width:34rem;font-size:1rem;line-height:2}.links{display:flex;flex-wrap:wrap;gap:.7rem;margin-top:2rem}.links a{color:inherit;border:1px solid;padding:.8rem 1rem;text-decoration:none}</style></head><body><main class="wrap"><p>LOST BETWEEN THE WINDOWS</p><div class="code">404</div><p class="copy">この窓は、移動したか、まだ公開されていません。入口へ戻るか、別の世界を歩いてみてください。</p><nav class="links"><a href="/">HOMEへ</a><a href="/prototype/worlds.html">WORLDS TO ENTERへ</a></nav></main></body></html>`;
await writeFile(new URL('./dist/404.html',import.meta.url),notFound);
await writeFile(new URL('./dist/robots.txt',import.meta.url),`User-agent: *\nAllow: /\nDisallow: /prototype/editor-desk\nDisallow: /prototype/publication-preview.html\nSitemap: ${siteOrigin}/sitemap.xml\n`);
const sitemapPaths=[...new Set(['/','/app/','/mitate/','/en/mitate/',...publicHtml.map(path=>path==='/en/index.html'?'/en/':path).filter(path=>!path.endsWith('/index.html')).sort()])];
const lastmod=new Date().toISOString().slice(0,10);
const sitemap=`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapPaths.map(path=>`  <url><loc>${siteOrigin}${path}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n')}\n</urlset>\n`;
await writeFile(new URL('./dist/sitemap.xml',import.meta.url),sitemap);
await writeFile(new URL('./dist/site.webmanifest',import.meta.url),JSON.stringify({name:'HOLOS 88 — A Museum of Relationships',short_name:'HOLOS 88',start_url:'/',display:'standalone',background_color:'#f1ede3',theme_color:'#162328',icons:[{src:'/assets/social/apple-touch-icon.png',sizes:'512x512',type:'image/png'}]},null,2));
await cp(new URL('./dist/prototype/index.html',import.meta.url),new URL('./dist/index.html',import.meta.url));
const rootHome=await readFile(new URL('./dist/index.html',import.meta.url),'utf8');
await writeFile(new URL('./dist/index.html',import.meta.url),rootHome.replaceAll(`${siteOrigin}/prototype/index.html`,`${siteOrigin}/`));
console.log('Built reconstruction as the public HOME and preserved the legacy HOME at /legacy/.');
console.log(`Added publication copyright: ${await buildPublicationCopyright(new URL('./dist/',import.meta.url))} pages.`);
await cp(new URL('./app/',import.meta.url),new URL('./dist/app/',import.meta.url),{recursive:true,force:true});
console.log('Copied the calendar app to /app/.');
await cp(new URL('./mitate/ja/',import.meta.url),new URL('./dist/mitate/',import.meta.url),{recursive:true,force:true});
await cp(new URL('./mitate/en/',import.meta.url),new URL('./dist/en/mitate/',import.meta.url),{recursive:true,force:true});
console.log('Copied Mitate & Shitate to /mitate/ and /en/mitate/.');
