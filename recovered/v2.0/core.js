const sqlv=v=>v===null?'NULL':typeof v==='number'?String(v):"'"+String(v).replaceAll("'","''")+"'";
const ins=(table,row)=>`INSERT INTO "${table}" (${Object.keys(row).map(k=>'"'+k+'"').join(',')}) VALUES (${Object.values(row).map(sqlv).join(',')});`;
const catName=id=>DB.categories.find(x=>x[0]===Number(id))?.[1]||'Category '+id;
const catTarget=(id,neg=false)=>[neg?2:1,Number(id)];
const effects={
ki:['Ki',5,0],atk:['ATK',1,2],def:['DEF',2,2],both:['ATK & DEF',3,2],guard:['Guards all attacks',78,0],effective:['Attacks effective against all Types',76,0],dodge:['Chance to evade',91,2],crit:['Chance to perform a critical hit',90,2],dr:['Damage reduction',13,2],additional:['Additional Super Attack',81,0]
};
function makeSQL(p){
const C=Number(p.id),card=C*10+1, base=C*10, A=C*1000, lines=[],add=(t,o)=>lines.push(ins(t,o));let targets=0,targetRows=0,skillN=0;
const target=parts=>{let id=A+500+(++targets);add('sub_target_type_sets',{id});for(const [type,val] of parts)add('sub_target_types',{id:A+700+(++targetRows),sub_target_type_set_id:id,target_value_type:type,target_value:val});return id};
add('characters',{id:C,name:p.name,race:0,sex:0,size:4});add('card_unique_infos',{id:C,name:p.title||p.name});
const L=p.leader, c1=Number(L.category), extra=L.extras.map(Number).filter(Boolean), x=Number(L.extra);
const leaderDesc=`"${catName(c1)}" Category Ki +${L.ki}, \nHP +${L.hp}% and ATK & DEF +${L.atk}%/${L.def}%`+(extra.length&&x?`, \nplus an additional HP, ATK & DEF +${x}% \nfor characters who also belong to \n${extra.map(y=>'"'+catName(y)+'"').join(' or ')} Category`:'');
add('leader_skill_sets',{id:C,name:p.leaderName||'Leader Skill',description:leaderDesc.replace('ATK & DEF +'+L.atk+'%/'+L.def+'%',L.atk===L.def?'ATK & DEF +'+L.atk+'%':'ATK +'+L.atk+'% and DEF +'+L.def+'%')});
const t=target([catTarget(c1)]);let li=0;const lead=(tg,eff,vals,calc)=>add('leader_skills',{id:A+300+(++li),leader_skill_set_id:C,exec_timing_type:1,target_type:2,sub_target_type_set_id:tg,efficacy_type:eff,efficacy_values:JSON.stringify(vals),calc_option:calc});
lead(t,104,[+L.hp,+L.atk,+L.def],2);lead(t,5,[+L.ki,0,0],0);
if(x)extra.forEach((id,i)=>lead(target([catTarget(c1),...extra.slice(0,i).map(v=>catTarget(v,true)),catTarget(id)]),104,[x,x,x],2));
const desc=[];let firstSkill=null;
for(const s of p.passives){
 const [label,eff,calc]=effects[s.effect];const n=+s.value,v2=+s.value2;let condition=null,timing=1,turn=1,once=0,sub=0,type=1,head='Basic effect(s)';
 if(s.when==='entry'){turn=+s.turns;once=1;head="Upon the character's entry";}
 if(s.when==='hit'){timing=6;head='When receiving an attack';}
 if(s.when==='hit7'){timing=6;condition={source:'1651',compiled:1651};head="When receiving an attack for 7 turns from entry";}
 if(s.when==='ki24'){timing=4;condition={source:'1024',compiled:1024};head='When attacking with 24 Ki';}
 if(s.when==='team'){const row=DB.teamConditions.find(x=>x[1]===+s.category&&x[2]===+s.count);if(!row)throw Error('Condição de equipe não mapeada');condition={source:String(row[0]),compiled:row[0]};head=`When ${s.count} or more "${catName(s.category)}" Category allies are on the team`;}
 if(s.target==='allies'){type=2;sub=target([catTarget(s.allyCat)]);}
 if(s.target==='other'){type=16;sub=target([catTarget(s.allyCat)]);}
 const id=A+100+(++skillN);if(s.when==='entry'&&!firstSkill)firstSkill=id;
 let e1=n,e2=0,e3=0;if(s.effect==='both')e2=v2;if(s.effect==='additional'){e1=0;e3=100;}if(s.effect==='dr')e1=100-n;if(['guard','effective'].includes(s.effect))e1=0;
 const text=s.effect==='ki'?'Ki +'+n:s.effect==='both'?(n===v2?'ATK & DEF '+n+'%':'ATK '+n+'% and DEF '+v2+'%')+'{passiveImg:up_g}':s.effect==='additional'?'Launches an additional Super Attack':['guard','effective'].includes(s.effect)?label:label+' '+n+'%{passiveImg:up_g}';
 desc.push({head,line:'- '+(once?'{passiveImg:once}':'')+(s.target==='self'?'':`"${catName(s.allyCat)}" Category allies: `)+text+(once?' for '+turn+' turns':'')});
 add('passive_skills',{id,name:p.passiveName,exec_timing_type:timing,exec_game_type:0,efficacy_type:eff,target_type:type,sub_target_type_set_id:sub,calc_option:calc,turn,is_once:once,probability:100,causality_conditions:condition?JSON.stringify(condition):null,eff_value1:e1,eff_value2:e2,eff_value3:e3,efficacy_values:'{}'});
 add('passive_skill_set_relations',{id:A+200+skillN,passive_skill_set_id:C,passive_skill_id:id});
}
let pd='';const groups=new Map();for(const d of desc){if(!groups.has(d.head))groups.set(d.head,[]);groups.get(d.head).push(d.line)}for(const [h,v] of groups)pd+='*'+h+'*\n'+v.join('\n')+'\n';
if(p.intro.enabled){if(!firstSkill)throw Error('A entrada exige pelo menos uma passiva "Primeira aparição".');pd=pd.replace("*Upon the character's entry*","*Activates the Entrance Animation \nupon the character's entry*");}
add('passive_skill_sets',{id:C,name:p.passiveName,itemized_description:pd.trim()});
const names={sa:'sp'+C+'1',ultra:'sp'+C+'2',intro:'pse'+C}, packs={sa:'sp_effect_a1_'+C+'1',ultra:'sp_effect_a1_'+C+'2',intro:'battle_'+C+'4'}, effectIds={sa:C*100+2,ultra:C*100+3,intro:C*100+4};
for(const [index,key] of ['sa','ultra'].entries()){
 const s=p[key], id=base+index+1, view=base+11+index;
 const raise=+s.atk===+s.def?`Raises ATK & DEF by ${s.atk}%`:`Raises ATK by ${s.atk}% and DEF by ${s.def}%`;
 const d=(s.description||raise+(+s.turns===999?'':' for '+s.turns+' turn(s)')+' and causes '+(index?'mega-colossal':'colossal')+' damage to enemy');
 add('special_sets',{id,name:s.name,description:d,aim_target:0,increase_rate:+s.damage,lv_bonus:index?10:5,is_inactive:0});
 add('specials',{id,special_set_id:id,type:'Special::NormalEfficacySpecial',efficacy_type:3,target_type:1,calc_option:2,turn:+s.turns,prob:100,eff_value1:+s.atk,eff_value2:+s.def,eff_value3:0});
 add('special_views',{id:view,script_name:names[key],cut_in_card_id:0,special_name_no:0,special_motion:0,lite_flicker_rate:70,special_category_id:1});
 add('card_specials',{id,card_id:card,special_set_id:id,priority:0,style:index?'Hyper':'Normal',lv_start:0,eball_num_start:index?18:12,view_id:view,card_costume_condition_id:0,special_bonus_id1:5,special_bonus_lv1:20,detail_view_priority:0});
 add('effect_packs',{id:effectIds[key],category:5,name:p.name+' '+s.name,pack_name:packs[key],scene_name:'ef_001',red:255,green:255,blue:255,alpha:255,lite_flicker_rate:70});
}
if(p.intro.enabled){add('effect_packs',{id:effectIds.intro,category:1,name:p.name+' entrance',pack_name:packs.intro,scene_name:'ef_001',red:255,green:255,blue:255,alpha:255,lite_flicker_rate:70});add('passive_skill_effects',{id:C,script_name:names.intro,lite_flicker_rate:70,bgm_id:null});lines.push(`UPDATE passive_skills SET passive_skill_effect_id=${C} WHERE id=${firstSkill};`);}
if(p.active?.enabled){const s=p.active, id=base+30, view=base+31, cs={3:4,4:5,5:200,6:388}[s.turn];if(!cs)throw Error('Turno de Active Skill não mapeado.');names.active='bs'+C;packs.active='battle_'+C+'5';effectIds.active=C*100+5;
 const parts=[];if(s.atk)parts.push('ATK +'+s.atk+'%');if(s.def)parts.push('DEF +'+s.def+'%');if(s.ki)parts.push('Ki +'+s.ki);
 if(!parts.length)throw Error('Adicione um efeito à Active Skill.');
 add('active_skill_sets',{id,name:s.name,effect_description:(s.target===2?'All allies: ':'')+parts.join(', ')+' for '+s.duration+' turn(s)',condition_description:'Can be activated starting from turn '+s.turn+' from start of battle (once only)',turn:s.duration,exec_limit:1,causality_conditions:JSON.stringify({source:String(cs),compiled:cs}),special_view_id:view,bgm_id:null});
 let i=0;for(const [eff,val,calc] of [[1,s.atk,2],[2,s.def,2],[5,s.ki,0]])if(val)add('active_skills',{id:base+40+(++i),active_skill_set_id:id,target_type:s.target,sub_target_type_set_id:0,calc_option:calc,efficacy_type:eff,eff_val1:val,eff_val2:0,eff_val3:0,efficacy_values:'{}'});
 add('card_active_skills',{id,card_id:card,active_skill_set_id:id});add('special_views',{id:view,script_name:names.active,cut_in_card_id:0,special_name_no:0,special_motion:0,lite_flicker_rate:70,special_category_id:1});
 add('effect_packs',{id:effectIds.active,category:1,name:p.name+' active',pack_name:packs.active,scene_name:'ef_001',red:255,green:255,blue:255,alpha:255,lite_flicker_rate:70});}
const e=+p.element;
const o={id:card,name:p.name,character_id:C,card_unique_info_id:C,cost:+p.cost,rarity:5,hp_init:Math.round(p.hp*.3),hp_max:+p.hp,atk_init:Math.round(p.atk*.3),atk_max:+p.atk,def_init:Math.round(p.def*.3),def_max:+p.def,element:e,lv_max:150,skill_lv_max:20,grow_type:50,price:50000,exp_type:25,training_exp:8000,special_motion:1,passive_skill_set_id:C,leader_skill_set_id:C};
p.links.forEach((id,i)=>o['link_skill'+(i+1)+'_id']=+id);
Object.assign(o,{eball_mod_min:50,eball_mod_num100:3,eball_mod_mid:150,eball_mod_mid_num:12,eball_mod_max:200,eball_mod_max_num:24,max_level_reward_id:1,max_level_reward_type:'1',collectable_type:1,face_x:336,face_y:769,selling_exchange_point:15000,awakening_element_type:e>=20?2:1,potential_board_id:20+e%10,open_at:'2026-12-01 00:00:00'});
add('cards',o);add('card_category_id_aggregations',{id:card,card_id:card,card_category_ids:JSON.stringify(p.categories.map(Number))});
return {sql:'-- Original custom LR card exported by Eclipse Card Studio\n'+lines.join('\n')+'\n',names,packs,effectIds,base,card,C};
}
function movieLua(key,p,m){const s=p[key],end=Math.round(+s.seconds*60),impact=Math.round(+s.impact*60),e=m.effectIds[key];if(key==='active')return `if _IS_SKIP_ == 1 then endPhase(5) return end\nsetDisp(0,0,0)\nsetDisp(0,1,0)\nsetupMovie(0,${e},0,1)\nstopMovie(${end})\nsetDisp(${end+1},0,1)\nsetDisp(${end+1},1,1)\nendPhase(${end+5})\n`;if(key==='intro')return `if _IS_SKIP_ == 1 then endPhase(5) return end\nif type(setVisibleUI) == "function" then setVisibleUI(0,0) end\nsetEnvZoomEnable(0,0)\nsetDisp(0,0,0)\nsetDisp(0,1,0)\nsetupMovie(0,${e},0,1)\nif type(scaleMovie) == "function" then scaleMovie(0,${+s.scale},${+s.scale}) end\nstopMovie(${end})\nsetDisp(${end+1},0,1)\nsetDisp(${end+1},1,1)\nsetEnvZoomEnable(${end+2},1)\nif type(setVisibleUI) == "function" then setVisibleUI(${end+3},1) end\nendPhase(${end+5})\n`;
return `if _IS_DODGE_ == 1 then endPhase(20) return end\nif _IS_SKIP_ == 1 then dealDamage(1) endPhase(5) return end\nsetEnvZoomEnable(0,0)\nsetDisp(0,0,0)\nsetDisp(0,1,0)\nsetupMovie(0,${e},0,1)\ndealDamage(${impact})\nstopMovie(${end})\nsetDisp(${end+1},0,1)\nif _IS_DEAD_ ~= 1 then setDisp(${end+1},1,1) end\nsetEnvZoomEnable(${end+2},1)\nendPhase(${end+5})\n`;}
const utf=new TextEncoder();
const ct=Array.from({length:256},(_,i)=>{let c=i;for(let j=0;j<8;j++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c>>>0;});
function crc32(b){let c=0xffffffff;for(const v of b)c=ct[(c^v)&255]^(c>>>8);return (c^0xffffffff)>>>0}
function zipStore(files){const parts=[],central=[];let off=0,cs=0;const h=(len)=>{const a=new Uint8Array(len);return [a,new DataView(a.buffer)]};
for(const [name,data] of Object.entries(files)){const n=utf.encode(name),b=typeof data==='string'?utf.encode(data):data,crc=crc32(b),[l,v]=h(30);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,crc,true);v.setUint32(18,b.length,true);v.setUint32(22,b.length,true);v.setUint16(26,n.length,true);parts.push(l,n,b);
const [c,d]=h(46);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);d.setUint32(16,crc,true);d.setUint32(20,b.length,true);d.setUint32(24,b.length,true);d.setUint16(28,n.length,true);d.setUint32(42,off,true);central.push(c,n);cs+=46+n.length;off+=30+n.length+b.length;}
const [e,v]=h(22),count=Object.keys(files).length;v.setUint32(0,0x06054b50,true);v.setUint16(8,count,true);v.setUint16(10,count,true);v.setUint32(12,cs,true);v.setUint32(16,off,true);return new Blob([...parts,...central,e],{type:'application/zip'});}

const originalMovieLua=movieLua;
movieLua=function(key,p,m){
 let script=originalMovieLua(key,p,m);
 const cues=(p.cues?.[key]||[]).filter(c=>Number.isInteger(c.id)&&c.id>0&&Number.isFinite(c.time)&&c.time>=0&&c.time<p[key].seconds);
 if(cues.length){const pos=script.lastIndexOf('endPhase(');script=script.slice(0,pos)+cues.map(c=>'playSe('+Math.round(c.time*60)+','+c.id+')').join('\n')+'\n'+script.slice(pos);}
 return script;
};
