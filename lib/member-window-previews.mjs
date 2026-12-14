import {readFile,writeFile,mkdir} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Public input contains selected opening paragraphs only, never the paid manuscript.
export async function buildMemberWindowPreviews(){
  const data=JSON.parse(await readFile(new URL('content/member-window-previews.json',root),'utf8'));
  const template=await readFile(new URL('content/templates/member-window-preview.html',root),'utf8');
  const folder=new URL('prototype/reconstruction-01/member-windows/',root);
  await mkdir(folder,{recursive:true});
  const freeMaster=await readFile(new URL('content/drafts/she-creates/body-clock-free.md',root),'utf8');
  const freeTemplate=await readFile(new URL('content/templates/she-creates/body-clock-free.html',root),'utf8');
  const figure=await readFile(new URL('content/templates/she-creates/body-clock-free-figure.html',root),'utf8');
  const body=freeMaster.split('\n---')[0].split('\n\n').filter(p=>p&&!p.startsWith('# '));
  let heading=0;
  const freeHtml=body.map((p,i)=>{
    if(p.startsWith('## ')){
      heading++;
      return (heading===2?figure:'')+`<h2>${esc(p.slice(3))}</h2>`;
    }
    return `<p${i===0?' class="opening"':''}>${esc(p)}</p>`;
  }).join('\n')+'<div class="member-invitation app-peek"><div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:0 0 .9rem"><img src="/prototype/assets/life-app/life-form.jpg" alt="暮らしの暦の記録の画面。今日の気持ちを四つの絵から選ぶ" style="display:block;width:100%;height:auto;border:1px solid var(--line)"><img src="/prototype/assets/life-app/life-cal.jpg" alt="暮らしの暦の月の暦の画面。記録が円い暦の上に並ぶ" style="display:block;width:100%;height:auto;border:1px solid var(--line)"><img src="/prototype/assets/life-app/star-sign.jpg" alt="星の記録の画面。今日のしるしとして古いタロットの絵札が一枚出ている" style="display:block;width:100%;height:auto;border:1px solid var(--line)"><img src="/prototype/assets/life-app/star-night.jpg" alt="夜9時ごろに届くメッセージの画面" style="display:block;width:100%;height:auto;border:1px solid var(--line)"></div>開発中の画面です。見本の記録と生まれた日は架空のものです。<br>できあがったら、HOLOSの便りでお知らせします。<br><a href="https://holos88.substack.com/subscribe">HOLOSの便りに登録する ↗</a></div>';
  await writeFile(new URL('body-clock-free.html',folder),freeTemplate.replace('<main ', '<main id="article-top" ').replace('{{FREE_BODY}}',()=>freeHtml));
  await writeFile(new URL('prototype/reconstruction-01/articles/the-body-keeps-more-than-one-clock.html',root),freeTemplate.replace('{{FREE_BODY}}',()=>freeHtml));
  const drafts=data.items.filter(item=>item.status==='review-draft');
  for(const item of drafts){
    if(!/^[a-z0-9-]+$/.test(item.slug)||!item.opening?.length)throw new Error('Missing public opening: '+item.slug);
    const values={TITLE:esc(item.title),TITLE_DISPLAY:item.title.split(/(?<=、)/).map(part=>`<span class="title-phrase">${esc(part)}</span>`).join(''),SERIES:esc(item.series),OPENING:item.opening.map(p=>`<p>${esc(p)}</p>`).join('\n'),OUTLINE:item.outline.map(p=>`<li>${esc(p)}</li>`).join(''),SUBSTACK:esc(data.substack),PATREON:esc(data.patreon),FREE_ARTICLE:esc(item.sourceArticle)};
    const html=template.replace(/\{\{([A-Z_]+)\}\}/g,(_,key)=>{
      if(!(key in values))throw new Error('Unknown preview slot: '+key);
      return values[key];
    });
    await writeFile(new URL(item.slug+'.html',folder),html);
  }
  console.log(`Built member opening previews: ${drafts.length}; planned manuscripts remain queued.`);
}
