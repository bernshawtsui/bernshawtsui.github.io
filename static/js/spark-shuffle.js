{
const CH=[
['o101','ord','#101','cust 42',0],['o102','ord','#102','cust 7',1],['o103','ord','#103','cust 42',0],
['o104','ord','#104','cust 7',1],['o105','ord','#105','cust 42',0],['o106','ord','#106','cust 18',0],
['cAnn','cus','Ann','cust 42',0],['cBob','cus','Bob','cust 7',1],['cCara','cus','Cara','cust 18',0],['cDan','cus','Dan','cust 9',1],
['jC106','join','Cara · #106','cust 18',0],['jA101','join','Ann · #101','cust 42',0],['jA103','join','Ann · #103','cust 42',0],['jA105','join','Ann · #105','cust 42',0],
['jB102','join','Bob · #102','cust 7',1],['jB104','join','Bob · #104','cust 7',1],['jDn','join','Dan · null','cust 9',1],
['n0','cnt','4 rows','R0 count',0],['n1','cnt','3 rows','R1 count',1],['tot','tot','7','count()',-1]
];
const F={'file-o1':['o101','o102','o103'],'file-c':['cAnn','cBob','cCara','cDan'],'file-o2':['o104','o105','o106']};
const B={'task-A1':['o101','o102','o103'],'task-B1':['cAnn','cBob','cCara','cDan'],'task-A2':['o104','o105','o106']};
const BS={'task-A1':['o101','o103','o102'],'task-B1':['cAnn','cCara','cBob','cDan'],'task-A2':['o105','o106','o104']};
const D={'disk-A1-p0':['o101','o103'],'disk-A1-p1':['o102'],'disk-B1-p0':['cAnn','cCara'],'disk-B1-p1':['cBob','cDan'],'disk-A2-p0':['o105','o106'],'disk-A2-p1':['o104']};
const R={'r0-cust':['cAnn','cCara'],'r0-ord':['o101','o103','o105','o106'],'r1-cust':['cBob','cDan'],'r1-ord':['o102','o104']};
const RS={'r0-cust':['cCara','cAnn'],'r0-ord':['o106','o101','o103','o105'],'r1-cust':['cBob','cDan'],'r1-ord':['o102','o104']};
const J=Object.assign({},RS,{'r0-out':['jC106','jA101','jA103','jA105'],'r1-out':['jB102','jB104','jDn']});
const PC=Object.assign({},RS,{'r0-out':['jC106','jA101','jA103','jA105','n0'],'r1-out':['jB102','jB104','jDn','n1']});
const S2=Object.assign({},J,{'d-in':['n0','n1']});
const FIN=Object.assign({},S2,{'nb':['tot']});
const REM=['o105','o106','o102','cBob','cDan'];
const MD={cCara:[0,1],o106:[0,1],cAnn:[.7,3],o101:[.7,1],o103:[1.4,1],o105:[2.1,1],cBob:[0,2],o102:[0,1],o104:[.7,1],cDan:[1.4,1]};
const OD={jC106:.3,jA101:1,jA103:1.7,jA105:2.4,jB102:.3,jB104:1,jDn:1.7};
const P='<b>In the query profile:</b> ';
const STEPS=[
{t:'Rows that must meet are in different files',on:['files'],place:F,
d:'Holds the plan. Nothing has run yet, because <code>.join()</code> is lazy.',
x:'Ann is customer 42. Her orders 101 and 103 are in orders file 1, order 105 is in orders file 2, and her name is in the customers file. Different files are read by different tasks, and a task can only join rows it holds. So before any joining, Spark has to bring every row with the same <code>customer_id</code> to the same task. That is what the shuffle does.'},
{t:'The driver plans stages before anything runs',on:[],place:F,
d:'Plan → A: scan orders, shuffle write · B: scan customers, shuffle write · C: shuffle read, sort, merge join, partial count, shuffle write · D: final count',
x:'<code>.count()</code> is an action, so the driver turns your code into a physical plan, picks a sort-merge join because of the hint, and cuts the plan into stages wherever an Exchange (a shuffle) appears. Stages A and B don\'t depend on each other, so they can run at the same time. Stage C must wait for both.'},
{t:'One map task per input file',on:['files','map'],place:B,
d:'Scheduling 3 map tasks on free cores: A1 and B1 on worker 1, A2 on worker 2',
x:'The driver cuts the input into chunks of about 128 MB (<code>spark.sql.files.maxPartitionBytes</code>) and sends one task per chunk to a free core. Each file here is one chunk, so there are three map tasks. A task doesn\'t load the table into memory: it streams through its file a batch at a time, reading only the columns the query needs. Which worker gets which task is simply wherever a core was free.',
p:'Scan Table node'},
{t:'Hash partitioning gives every row a shuffle partition',on:['map'],place:B,
d:'Map tasks running',
x:'For each row, the map task computes <code>hash(customer_id) % N</code>, where N is <code>spark.sql.shuffle.partitions</code>. Here N = 2 and the rule is <code>customer_id % 2</code>: customers 42 and 18 go to partition 0, customers 7 and 9 to partition 1. Both tables use the same rule, so Ann\'s name and all three of her orders get partition 0, whichever file they came from. Nothing has moved between tasks yet.'},
{t:'Each map task groups its rows by partition',on:['map'],place:BS,
d:'Map tasks running',
x:'Rows collect in a buffer in the task\'s share of execution memory, so they can be written in big sequential chunks. Before writing, the task sorts the buffer by <b>partition number only</b>. Inside a partition, rows keep the order they were read: A2 keeps #105 (customer 42) ahead of #106 (customer 18). Sorting by key, if needed, happens after the shuffle. If the buffer outgrows the task\'s memory, the task sorts what it has, writes it to scratch disk and carries on. That is map-side spill.',
p:'Shuffle node, Sink – Num bytes spilled to disk due to memory pressure'},
{t:'Shuffle write: one data file and one index file per map task',on:['disk'],place:D,
d:'Map status received → A1: p0 2 rows, p1 1 · B1: p0 2, p1 2 · A2: p0 2, p1 1',
x:'Each map task writes to the <b>local disk of the worker it ran on</b>: a data file with partition 0\'s rows, then partition 1\'s, plus an index file recording where each section starts. One map task\'s section for one partition is a <b>shuffle block</b>. Each task then reports its block sizes to the driver. Ann\'s rows are still in three different files, but every one of them is in partition 0.',
p:'Shuffle node, Sink – Num bytes written'},
{t:'Stage boundary: everyone waits',on:['r'],place:D,
d:'All 3 map tasks finished · real sizes: partition 0 = 6 rows, partition 1 = 4 rows · launching 2 reduce tasks',
x:'Stage C can\'t start until <b>every</b> map task in stages A and B has finished, because any of them might hold rows for any partition. Now the driver knows the real size of every block, and this is where AQE re-plans: it can merge small partitions, split a skewed one or switch to a broadcast join. With 64 small partitions, for example, AQE might read them as 5.',
p:'AQEShuffleRead – Number of partitions'},
{t:'Shuffle read: each reduce task collects its partition from every map task',on:['disk','r'],place:R,
d:'Telling R0 and R1 where their blocks are',
x:'R0 owns partition 0. It asks the driver where partition 0\'s blocks are, then fetches them from A1, B1 and A2. Blocks on its own worker are read from local disk; blocks on the other worker come over the network (dashed). <b>Only now does one task hold every row for customers 42 and 18 from both tables.</b> The shuffle files stay on disk until Spark cleans them up.',
p:'Shuffle node, Source – Local blocks read / Remote blocks read'},
{t:'Sort by customer_id',on:['r'],place:RS,
d:'Reduce tasks running',
x:'A sort-merge join needs both sides in key order. R0 sorts its customers (Cara 18, then Ann 42) and its orders (18, 42, 42, 42). R1\'s rows happen to be in order already. This is where reduce-side spill happens: if a partition is bigger than the task\'s memory, the sort writes sorted runs to scratch disk and merges them. A skewed partition hits this hardest.',
p:'Sort node'},
{t:'Merge join: two pointers walk down the sorted lists',on:['r'],place:J,
d:'Reduce tasks running',
x:'Each task moves a pointer down its customers and another down its orders. Keys match: output a joined row. Keys differ: advance the pointer with the smaller key. Neither pointer ever moves back. Dan has no orders, so the left join keeps him with nulls. No task talks to another, because each already holds everything for its keys.',
p:'Join node (Photon fuses it with the next Hash Aggregate)'},
{t:'Partial count inside each task',on:['r'],place:PC,
d:'Reduce tasks running',
x:'Joined rows aren\'t written anywhere. They flow straight into the next operator in the same task: a partial count. R0 counts 4 rows, R1 counts 3. Nobody has the total yet, because the rows are spread across tasks again.',
p:'Left Outer Join, Hash Aggregate node: one output row per task'},
{t:'A second, tiny shuffle',on:['r','final'],place:S2,
d:'Launching task D for the final count',
x:'To add the counts up, they must be in one place. Each reduce task shuffle-writes its single row into one partition, and task D in stage D shuffle-reads it. Same mechanism as before, just one row per task.',
p:'the small Shuffle node near the top, with as many rows as reduce tasks'},
{t:'Final count goes to the driver',on:['final'],place:FIN,
d:'Result received: 7',
x:'Task D adds 4 + 3 = 7 and sends one row to the driver, converted from Photon\'s columnar format to a row on the way. That\'s the number in your notebook.',
p:'Hash Aggregate → Result Query Stage'},
{t:'The same journey at real scale',on:[],place:FIN,
d:'At scale: thousands of map tasks, hundreds of shuffle partitions, many reduce tasks per worker',
x:'Real jobs take exactly this path with millions of rows and hundreds of shuffle partitions. Now suppose 40% of orders carry a placeholder <code>customer_id = -1</code>. Every one of those rows, in every file, hashes to the same partition, so one reduce task collects them all while the others get a normal share. That task does the biggest sort and the longest merge, and the whole stage waits for it. That is skew. Try it in the skew lab below.'}
];
const last=STEPS.length-1;
const $=id=>document.getElementById(id);
const flow=$('flow'),limbo=$('limbo');
const chips=new Map();
CH.forEach(([id,t,l,s,p])=>{const e=document.createElement('div');e.innerHTML='<b>'+l+'</b><span>'+s+'</span>';chips.set(id,{el:e,t:t,base:'chip '+t+(p>=0?' p'+p:'')});limbo.appendChild(e);});
const dots=$('dots');
dots.innerHTML=STEPS.map((s,i)=>'<button type="button" data-i="'+i+'" aria-label="Step '+(i+1)+': '+s.t.replace(/"/g,'&quot;')+'">'+(i+1)+'</button>').join('');
const rm=matchMedia('(prefers-reduced-motion: reduce)');
let cur=-1,timer=null;
function go(n){
n=Math.max(0,Math.min(last,n));
const s=STEPS[n],anim=cur>=0&&!rm.matches;
const before=new Map();
chips.forEach((c,id)=>{c.el.style.transitionDelay='';before.set(id,c.el.parentElement===limbo?null:c.el.getBoundingClientRect());});
const placed=new Set();
Object.keys(s.place).forEach(slot=>{const box=$(slot);s.place[slot].forEach(id=>{box.appendChild(chips.get(id).el);placed.add(id);});});
chips.forEach((c,id)=>{if(!placed.has(id))limbo.appendChild(c.el);});
chips.forEach((c,id)=>{
const e=c.el,base=c.t==='ord'||c.t==='cus';let k=c.base;
if(!base||n>=3)k+=' pt';
if(n===7&&REM.indexOf(id)>=0)k+=' rem';
if((base||c.t==='join')&&n>=10)k+=' spent';
if(c.t==='cnt'&&n>=12)k+=' spent';
e.style.removeProperty('--d');e.style.removeProperty('--n');
if(n===9&&MD[id]){k+=' match';e.style.setProperty('--d',MD[id][0]+'s');e.style.setProperty('--n',MD[id][1]);}
if(n===9&&OD[id]!==undefined)e.style.setProperty('--d',OD[id]+'s');
if(anim&&placed.has(id)&&!before.get(id))k+=' enter';
e.className=k;
});
if(anim){
const moved=[];
chips.forEach((c,id)=>{const b=before.get(id);if(!b||!placed.has(id))return;const a=c.el.getBoundingClientRect();const dx=b.left-a.left,dy=b.top-a.top;if(Math.abs(dx)>.5||Math.abs(dy)>.5){c.el.style.transition='none';c.el.style.transform='translate('+dx+'px,'+dy+'px)';moved.push(c.el);}});
void flow.offsetWidth;
moved.forEach((e,i)=>{e.style.transition='';e.style.transitionDelay=(i*40)+'ms';e.style.transform='';});
}
['card-A1','card-B1','card-A2'].forEach(id=>$(id).classList.toggle('done',n>=5));
flow.classList.toggle('written',n>=5);
flow.classList.toggle('wait',n===6);
document.querySelectorAll('.col').forEach(c=>c.classList.toggle('on',s.on.indexOf(c.dataset.col)>=0));
$('st-title').textContent=s.t;
$('st-text').innerHTML=s.x;
$('st-prof').innerHTML=s.p?P+s.p:'';
$('drvt').innerHTML=s.d;
$('cnt').textContent='Step '+(n+1)+' of '+STEPS.length;
$('prev').disabled=n===0;$('next').disabled=n===last;
dots.querySelectorAll('button').forEach((b,i)=>{if(i===n)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});
cur=n;
}
function stop(){if(timer){clearInterval(timer);timer=null;}$('play').textContent='Play';}
$('prev').addEventListener('click',()=>{stop();go(cur-1);});
$('next').addEventListener('click',()=>{stop();go(cur+1);});
$('play').addEventListener('click',()=>{if(timer){stop();return;}if(cur===last)go(0);$('play').textContent='Pause';timer=setInterval(()=>{if(cur>=last){stop();return;}go(cur+1);},5600);});
dots.addEventListener('click',e=>{const b=e.target.closest('button');if(b){stop();go(+b.dataset.i);}});
document.addEventListener('keydown',e=>{const t=e.target.tagName;if(t==='INPUT'||t==='SELECT'||t==='TEXTAREA')return;if(e.key==='ArrowRight'){stop();go(cur+1);}else if(e.key==='ArrowLeft'){stop();go(cur-1);}});
go(0);

const fmt=mb=>mb>=1024?(mb/1024).toFixed(mb>=10240?0:1)+' GB':mb>=10?Math.round(mb)+' MB':mb.toFixed(1)+' MB';
function skew(){
const T=+$('sz').value,N=+$('np').value,s=+$('sk').value/100,M=+$('mem').value*1024;
$('npo').textContent=N;$('sko').textContent=Math.round(s*100)+'%';$('memo').textContent=$('mem').value+' GB';$('axn').textContent='partition '+(N-1);
let seed=11;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
const w=[];for(let i=0;i<N;i++)w.push(.8+rnd()*.4);
const ws=w.reduce((a,b)=>a+b,0),h=Math.floor(N*.58);
const parts=w.map((x,i)=>(1-s)*T*x/ws+(i===h?s*T:0));
const lim=M/3,mx=Math.max(Math.max.apply(null,parts),lim)*1.06;
const bars=$('bars');bars.style.gap=N>90?'0':'1px';
bars.innerHTML=parts.map((v,i)=>'<i class="'+(i===h?'hot':v>lim?'sp':'')+'" style="height:'+Math.max(.5,v/mx*100).toFixed(2)+'%"></i>').join('')+'<div class="mline" style="bottom:'+(lim/mx*100).toFixed(2)+'%"><span>spill line ≈ '+fmt(lim)+'</span></div>';
const typ=(1-s)*T/N,hot=parts[h],sp=parts.filter(v=>v>lim).length,hot2=s*T+(1-s)*T/(2*N);
$('f-typ').textContent=fmt(typ);$('f-hot').textContent=fmt(hot);$('f-sp').textContent=sp+' of '+N;
$('f-v').textContent=s===0?'No hot key: every partition is about the same size, and doubling the partition count halves all of them.':'Doubling to '+(2*N)+' partitions takes a typical partition from '+fmt(typ)+' to '+fmt(typ/2)+', but the hot-key partition only goes from '+fmt(hot)+' to '+fmt(hot2)+'.';
}
['sz','np','sk','mem'].forEach(id=>$(id).addEventListener('input',skew));
skew();

const nf=x=>Math.round(x).toLocaleString('en-US');
function calc(){
const G=+$('cs').value,E=+$('ce').value,C=+$('cc').value,Mg=+$('cm').value,Tm=+$('ct').value;
if(!(G>0&&E>0&&C>0&&Mg>0)){$('c-s').innerHTML='<li>Enter positive numbers in every field.</li>';$('c-x').innerHTML='';['c-n','c-c','c-w','c-m'].forEach(i=>$(i).textContent='–');return;}
const raw=Math.ceil(G*1024/Tm),cores=E*C,need=Math.max(raw,2*cores),N=Math.ceil(need/cores)*cores,waves=N/cores,avg=G*1024/N,task=Math.max(0,(Mg-.3)*.6/C);
$('c-n').textContent=nf(N);$('c-c').textContent=nf(cores);$('c-w').textContent=nf(waves);$('c-m').textContent=task.toFixed(1)+' GB';
$('c-s').innerHTML=[
'From the data: '+nf(G*1024)+' MB ÷ '+Tm+' MB ≈ <b>'+nf(raw)+'</b> partitions.',
'From the cluster: '+E+' executors × '+C+' cores = <b>'+nf(cores)+'</b> cores; at least 2× that is '+nf(2*cores)+'.',
'Take the larger ('+nf(need)+') and round up to a multiple of '+nf(cores)+' so the last wave is full: <b>'+nf(N)+'</b> partitions in <b>'+nf(waves)+'</b> waves.',
'Memory per task ≈ ('+Mg+' GB − 0.3 GB reserved) × 0.6 ÷ '+C+' cores ≈ <b>'+task.toFixed(1)+' GB</b>, shared with any cached data.',
'Average partition ≈ '+fmt(avg)+', about '+fmt(avg*3)+' in memory: '+(avg*3<=task*1024?'fits.':'<b>doesn\'t fit, expect spill</b>.')
].map(x=>'<li>'+x+'</li>').join('');
let w='';
if(avg*3>task*1024)w+='<p class="warn">Raise the partition count, use fewer cores per executor or bigger executors, until the average partition fits.</p>';
if(N>20000)w+='<p class="warn">Shuffle blocks grow as map tasks × reduce partitions. At '+nf(N)+' partitions that can reach hundreds of millions of blocks, straining the shuffle service and driver. At this scale a 256–512 MB target is common, as long as tasks don\'t spill.</p>';
$('c-x').innerHTML=w;
}
['cs','ce','cc','cm','ct'].forEach(id=>$(id).addEventListener('input',calc));
calc();
}

// On phones, .stack tables drop their header row and label each cell from data-l.
document.querySelectorAll('.ss table.stack').forEach(t=>{
const h=[...t.querySelectorAll('thead th')].map(th=>th.textContent);
t.querySelectorAll('tbody tr').forEach(r=>[...r.cells].forEach((c,i)=>{c.dataset.l=h[i]||'';}));
});
