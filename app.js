let shopData={products:[],customers:[],credits:[],entries:[],sales:[],settings:{}};
let dataVersion=0;
let saveQueue=Promise.resolve();
document.body.inert=true;
const dataReady=(async()=>{
  const session=await fetch('/api/auth/session',{cache:'no-store'});
  if(session.status===401){location.replace(`login.html?next=${encodeURIComponent(location.pathname+location.search)}`);return}
  if(!session.ok)throw new Error('Login or server configuration is unavailable.');
  const response=await fetch('/api/data',{cache:'no-store'});
  if(response.status===401){location.replace(`login.html?next=${encodeURIComponent(location.pathname+location.search)}`);return}
  if(!response.ok)throw new Error('Shop data could not be loaded from the server.');
  const result=await response.json();
  shopData={...shopData,...result.data};
  dataVersion=result.version;
  const settings=shopData.settings||{};
  for(const [key,id] of Object.entries({name:'sName',phone:'sPhone',email:'sEmail',address:'sAddress'})){
    const field=document.getElementById(id);
    if(field&&settings[key]!==undefined)field.value=settings[key];
  }
  document.body.inert=false;
})().catch(error=>{
  const notice=document.createElement('p');
  notice.className='toast show';
  notice.textContent=error.message;
  document.body.prepend(notice);
});
dataReady.catch(()=>{});
const db=()=>shopData;
const save=data=>{
  shopData=data;
  const snapshot=JSON.parse(JSON.stringify(data));
  saveQueue=saveQueue.then(async()=>{
    await dataReady;
    const response=await fetch('/api/data',{
      method:'PUT',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({data:snapshot,version:dataVersion})
    });
    if(response.status===401){location.replace('login.html');return}
    if(response.status===409){toast('Data changed on another device. Reload this page before continuing.');return false}
    if(!response.ok)throw new Error('Could not save shop data to the server.');
    dataVersion=(await response.json()).version;
    return true;
  }).catch(error=>{toast(error.message);return false});
  return saveQueue;
};
const money=n=>'R'+Number(n||0).toFixed(2);const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));function toast(m){let e=document.getElementById('toast');if(e){e.textContent=m;e.classList.add('show');setTimeout(()=>e.classList.remove('show'),2400)}}function icons(){if(window.lucide)lucide.createIcons()}document.addEventListener('DOMContentLoaded',()=>{let t=document.getElementById('today');if(t)t.textContent=new Date().toLocaleDateString('en-ZA',{day:'numeric',month:'short'});icons()});function status(p){if(p.expiry&&new Date(p.expiry+'T23:59:59')<new Date())return'Expired';return Number(p.qty)<=Number(p.low)?'Low stock':'In stock'}function renderDashboard(){let d=db(),low=d.products.filter(p=>+p.qty<=+p.low);statProducts.textContent=d.products.length;statLow.textContent=low.length;statCustomers.textContent=d.customers.length;statCredit.textContent=money(d.credits.filter(c=>!c.paid).reduce((s,c)=>s+c.amount,0));lowStockList.className=low.length?'product-list':'list-card empty-state';lowStockList.innerHTML=low.length?low.slice(0,5).map(rowProduct).join(''):'<i data-lucide="package-check"></i><b>You are all caught up</b><span>Low-stock products will appear here.</span>';icons()}let filter='all';function setFilter(f,b){filter=f;document.querySelectorAll('.chip').forEach(x=>x.classList.remove('active'));b.classList.add('active');renderProducts()}function rowProduct(p){let st=status(p);return `<div class="product-row">${p.image?`<img class="product-thumb" src="${p.image}">`:'<div class="product-placeholder"><i data-lucide="package"></i></div>'}<div class="product-info"><b>${esc(p.name)}</b><small>${esc(p.barcode||'No barcode')} · ${p.qty} in stock · <span class="badge ${st==='Expired'?'danger':st==='Low stock'?'warn':''}">${st}</span></small><div class="row-actions"><button class="mini-action" onclick="location.href='add-product.html?id=${p.id}'">Edit</button><button class="mini-action" onclick="delProduct('${p.id}')">Delete</button></div></div><div class="product-price">${money(p.price)}</div></div>`}function renderProducts(){let d=db(),q=(document.getElementById('productSearch')?.value||new URLSearchParams(location.search).get('q')||'').toLowerCase(),a=d.products.filter(p=>(p.name+' '+p.barcode).toLowerCase().includes(q));if(filter==='low')a=a.filter(p=>+p.qty<=+p.low);if(filter==='expired')a=a.filter(p=>p.expiry&&new Date(p.expiry+'T23:59:59')<new Date());productCount.textContent=a.length+' products';productList.innerHTML=a.length?a.map(rowProduct).join(''):'<div class="list-card empty-state"><i data-lucide="package-open"></i><b>No products found</b><span>Add a product or change your search.</span><a class="primary-btn small" href="add-product.html">Add product</a></div>';icons()}function delProduct(id){if(confirm('Delete this product?')){let d=db();d.products=d.products.filter(p=>p.id!==id);save(d);renderProducts()}}function dataURL(file){return new Promise((ok,no)=>{let r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(file)})}function setupProduct(){let f=document.getElementById('productForm');if(!f)return;let id=new URLSearchParams(location.search).get('id'),old=id?db().products.find(p=>p.id===id):null;if(old){formHeading.textContent='Edit product';for(let [k,v] of Object.entries({productId:old.id,pName:old.name,pBarcode:old.barcode,pPrice:old.price,pCost:old.cost,pQty:old.qty,pLow:old.low,pExpiry:old.expiry,pCategory:old.category}))document.getElementById(k).value=v??'';if(old.image){imagePreview.src=old.image;imagePreview.hidden=false}}let code=new URLSearchParams(location.search).get('barcode');if(code)pBarcode.value=code;pImage.addEventListener('change',async e=>{if(e.target.files[0]){imagePreview.src=await dataURL(e.target.files[0]);imagePreview.hidden=false}});f.addEventListener('submit',async e=>{e.preventDefault();let d=db(),pid=productId.value,existing=d.products.find(p=>p.id===pid),image=existing?.image||'';if(pImage.files[0])image=await dataURL(pImage.files[0]);let p={id:pid||crypto.randomUUID(),name:pName.value.trim(),barcode:pBarcode.value.trim(),price:+pPrice.value,cost:+pCost.value||0,qty:+pQty.value,low:+pLow.value||0,expiry:pExpiry.value,category:pCategory.value,image};if(p.barcode&&d.products.some(x=>x.barcode===p.barcode&&x.id!==p.id)){toast('Barcode already assigned');return}if(existing)d.products=d.products.map(x=>x.id===pid?p:x);else d.products.push(p);save(d);toast('Product saved');setTimeout(()=>location.href='products.html',450)})}function showPrice(code){let p=db().products.find(x=>x.barcode.trim()===String(code).trim());scanResult.innerHTML=p?`<div class="result-card"><span class="badge">Product found</span><h2>${esc(p.name)}</h2><p class="muted">${esc(p.category)} · Barcode ${esc(p.barcode)}</p><div class="eyebrow" style="margin-top:18px">SELLING PRICE</div><div class="result-price">${money(p.price)}</div><p class="muted">Available stock: <b>${p.qty}</b></p><p class="muted">Stock status: ${status(p)}</p><a class="secondary-btn" href="add-product.html?id=${p.id}">Edit product</a></div>`:`<div class="result-card"><span class="badge danger">Not registered</span><h3>Product not found</h3><p class="muted">Barcode: ${esc(code)}</p><a class="primary-btn" href="add-product.html?barcode=${encodeURIComponent(code)}">Add this product</a></div>`;icons()}let html5Scanner=null,scannerRunning=false,scanLocked=false;
async function startCamera(){
  const startBtn=document.getElementById('startScan');
  const stopBtn=document.getElementById('stopScan');
  const placeholder=document.getElementById('scanPlaceholder');
  const status=document.getElementById('scanStatus');
  const readerEl=document.getElementById('reader');
  try{
    if(!window.isSecureContext){throw new Error('Camera access needs HTTPS or localhost.');}
    if(!navigator.mediaDevices?.getUserMedia){throw new Error('This browser cannot access the camera. Try Safari on the latest iOS.');}
    if(typeof window.Html5Qrcode!=='function'){throw new Error('The barcode scanning library did not load. Check your internet connection and reload.');}
    if(scannerRunning)return;
    scanLocked=false;
    placeholder.hidden=true;
    startBtn.hidden=true;
    stopBtn.hidden=false;
    status.textContent='Starting camera…';
    html5Scanner=new Html5Qrcode('reader',{
      formatsToSupport:[
        Html5QrcodeSupportedFormats.EAN_13,
        Html5QrcodeSupportedFormats.EAN_8,
        Html5QrcodeSupportedFormats.UPC_A,
        Html5QrcodeSupportedFormats.UPC_E,
        Html5QrcodeSupportedFormats.CODE_128,
        Html5QrcodeSupportedFormats.CODE_39,
        Html5QrcodeSupportedFormats.ITF,
        Html5QrcodeSupportedFormats.CODABAR
      ],
      verbose:false
    });
    const config={fps:12,qrbox:{width:Math.min(290,Math.max(220,Math.floor(readerEl.clientWidth*.78))),height:130},aspectRatio:1.777};
    await html5Scanner.start(
      {facingMode:'environment'},
      config,
      decodedText=>{
        if(scanLocked)return;
        scanLocked=true;
        const code=String(decodedText).trim();
        document.getElementById('manualBarcode').value=code;
        status.textContent='Barcode detected: '+code+' — looking up product…';
        showPrice(code);
        stopCamera();
      },
      ()=>{}
    );
    scannerRunning=true;
    status.textContent='Scanning… Hold the product barcode steady inside the frame.';
  }catch(e){
    status.textContent=e?.message||'Could not start the barcode scanner.';
    toast(status.textContent);
    await stopCamera();
  }
}
async function stopCamera(){
  const startBtn=document.getElementById('startScan');
  const stopBtn=document.getElementById('stopScan');
  const placeholder=document.getElementById('scanPlaceholder');
  if(html5Scanner&&scannerRunning){
    try{await html5Scanner.stop();}catch(e){}
    try{html5Scanner.clear();}catch(e){}
  }
  html5Scanner=null;
  scannerRunning=false;
  if(startBtn)startBtn.hidden=false;
  if(stopBtn)stopBtn.hidden=true;
  if(placeholder)placeholder.hidden=false;
}
function setupScan(){
  const form=document.getElementById('manualScanForm');
  form?.addEventListener('submit',e=>{e.preventDefault();const code=document.getElementById('manualBarcode').value.trim();if(code)showPrice(code)});
  document.getElementById('startScan')?.addEventListener('click',startCamera);
  document.getElementById('stopScan')?.addEventListener('click',stopCamera);
  window.addEventListener('pagehide',()=>{stopCamera()});
}
function setupCustomers(){let f=customerForm;if(!f)return;f.addEventListener('submit',e=>{e.preventDefault();let d=db(),id=customerId.value,c={id:id||crypto.randomUUID(),name:cName.value.trim(),phone:cPhone.value.trim(),note:cNote.value.trim()};d.customers=id?d.customers.map(x=>x.id===id?c:x):[...d.customers,c];save(d);renderCustomers();f.reset();customerId.value='';customerFormTitle.textContent='Add a customer'})}function renderCustomers(){let d=db(),q=(customerSearch?.value||'').toLowerCase(),a=d.customers.filter(c=>(c.name+' '+c.phone).toLowerCase().includes(q));customerList.innerHTML=a.length?a.map(c=>`<div class="record-row"><div class="product-placeholder"><i data-lucide="user-round"></i></div><div class="product-info"><b>${esc(c.name)}</b><small>${esc(c.phone||'No phone')} · ${esc(c.note||'Customer')}</small><div class="row-actions"><button class="mini-action" onclick="editCustomer('${c.id}')">Edit</button><button class="mini-action" onclick="deleteCustomer('${c.id}')">Delete</button></div></div></div>`).join(''):'<div class="list-card empty-state"><i data-lucide="users"></i><b>No customers yet</b><span>Add a customer to get started.</span></div>';icons()}function editCustomer(id){let c=db().customers.find(x=>x.id===id);customerId.value=c.id;cName.value=c.name;cPhone.value=c.phone;cNote.value=c.note;customerFormTitle.textContent='Edit customer';scrollTo({top:0,behavior:'smooth'})}function deleteCustomer(id){if(confirm('Delete customer?')){let d=db();d.customers=d.customers.filter(c=>c.id!==id);save(d);renderCustomers()}}function setupCredit(){let f=creditForm;if(!f)return;creditCustomer.innerHTML=db().customers.map(c=>`<option value="${c.id}">${esc(c.name)}</option>`).join('');f.addEventListener('submit',e=>{e.preventDefault();let d=db();d.credits.push({id:crypto.randomUUID(),customerId:creditCustomer.value,amount:+creditAmount.value,description:creditDescription.value,date:new Date().toISOString(),paid:false});save(d);f.reset();renderCredits();toast('Credit saved')})}function renderCredits(){let d=db(),due=d.credits.filter(c=>!c.paid).reduce((s,c)=>s+c.amount,0);creditTotal.textContent=money(due);creditList.innerHTML=d.credits.length?d.credits.slice().reverse().map(c=>{let name=d.customers.find(x=>x.id===c.customerId)?.name||'Unknown customer';return `<div class="record-row"><div class="product-info"><b>${esc(name)}</b><small>${esc(c.description)} · ${new Date(c.date).toLocaleDateString()}</small></div><div class="product-price">${money(c.amount)}<br><span class="badge ${c.paid?'':'warn'}">${c.paid?'Paid':'Unpaid'}</span><div class="row-actions"><button class="mini-action" onclick="togglePaid('${c.id}')">${c.paid?'Undo':'Mark paid'}</button></div></div></div>`}).join(''):'<div class="list-card empty-state"><i data-lucide="book-open"></i><b>No credit entries</b><span>Customer credit will appear here.</span></div>';icons()}function togglePaid(id){let d=db();d.credits=d.credits.map(c=>c.id===id?{...c,paid:!c.paid}:c);save(d);renderCredits()}function setupBook(){entryForm?.addEventListener('submit',e=>{e.preventDefault();let d=db();d.entries.push({id:crypto.randomUUID(),type:entryType.value,amount:+entryAmount.value,description:entryDescription.value,date:new Date().toISOString()});save(d);entryForm.reset();renderBook();toast('Entry recorded')})}function renderBook(){let a=db().entries,inc=a.filter(x=>x.type==='income').reduce((s,x)=>s+x.amount,0),exp=a.filter(x=>x.type==='expense').reduce((s,x)=>s+x.amount,0);incomeTotal.textContent=money(inc);expenseTotal.textContent=money(exp);netTotal.textContent=money(inc-exp);entryList.innerHTML=a.length?a.slice().reverse().map(x=>`<div class="record-row"><div class="product-info"><b>${esc(x.description)}</b><small>${x.type} · ${new Date(x.date).toLocaleDateString()}</small></div><strong class="product-price">${x.type==='income'?'+':'−'}${money(x.amount)}</strong></div>`).join(''):'<div class="list-card empty-state"><i data-lucide="wallet"></i><b>No entries yet</b><span>Record income and expenses.</span></div>';icons()}function renderBest(){let d=db(),rank={};d.sales.forEach(s=>(s.items||[]).forEach(i=>rank[i.productId]=(rank[i.productId]||0)+Number(i.qty)));let a=d.products.map(p=>({...p,sold:rank[p.id]||0})).sort((x,y)=>y.sold-x.sold);bestList.innerHTML=a.length?a.map((p,i)=>`<div class="record-row"><div class="product-placeholder">${i+1}</div><div class="product-info"><b>${esc(p.name)}</b><small>${p.sold} units sold · ${p.qty} in stock</small></div><strong class="product-price">${money(p.price)}</strong></div>`).join(''):'<div class="list-card empty-state"><i data-lucide="trending-up"></i><b>No products yet</b><span>Add products and record sales to build rankings.</span></div>';icons()}function setupSettings(){settingsForm?.addEventListener('submit',e=>{e.preventDefault();localStorage.setItem('bafanaStoreSettings',JSON.stringify({name:sName.value,phone:sPhone.value,email:sEmail.value,address:sAddress.value}));toast('Store details saved')})}
let saleCart=[];
function setupSales(){
 document.getElementById('saleCameraButton')?.addEventListener('click',()=>saleScannerRunning?stopSaleCamera():startSaleCamera());
 window.addEventListener('pagehide',stopSaleCamera);
 const search=document.getElementById('saleSearch');
 search?.addEventListener('input',renderSaleMatches);
 document.getElementById('saleAddByBarcode')?.addEventListener('submit',e=>{e.preventDefault();const code=document.getElementById('saleBarcode').value.trim();const p=db().products.find(x=>String(x.barcode||'').trim()===code);if(p){addToCart(p.id);e.target.reset()}else toast('No product found for that barcode')});
 document.getElementById('checkoutForm')?.addEventListener('submit',completeSale);
 renderCart();
}
function renderSaleMatches(){
 const q=(document.getElementById('saleSearch')?.value||'').trim().toLowerCase(),box=document.getElementById('saleMatches');
 if(!box)return;
 if(!q){box.innerHTML='';return}
 const matches=db().products.filter(p=>(p.name+' '+(p.barcode||'')).toLowerCase().includes(q)).slice(0,8);
 box.innerHTML=matches.length?matches.map(p=>`<button type="button" class="sale-match" onclick="addToCart('${p.id}')"><span><b>${esc(p.name)}</b><small>${esc(p.barcode||'No barcode')} · ${p.qty} in stock</small></span><strong>${money(p.price)}</strong><i data-lucide="plus-circle"></i></button>`).join(''):'<div class="hint" style="padding:10px">No matching products.</div>';
 icons();
}
function addToCart(id){
 const p=db().products.find(x=>x.id===id);if(!p){toast('Product not found');return}
 const existing=saleCart.find(x=>x.productId===id),qty=existing?existing.qty+1:1;
 if(qty>Number(p.qty)){toast('Not enough stock available');return}
 if(existing)existing.qty++;else saleCart.push({productId:p.id,name:p.name,barcode:p.barcode||'',price:Number(p.price),qty:1});
 const search=document.getElementById('saleSearch');if(search)search.value='';
 const matches=document.getElementById('saleMatches');if(matches)matches.innerHTML='';
 renderCart();toast(p.name+' added');
}
function changeCartQty(id,delta){
 const item=saleCart.find(x=>x.productId===id);if(!item)return;
 const p=db().products.find(x=>x.id===id),next=item.qty+delta;
 if(next<=0)saleCart=saleCart.filter(x=>x.productId!==id);
 else if(next>Number(p?.qty||0)){toast('Quantity exceeds available stock');return}
 else item.qty=next;
 renderCart();
}
function cartTotal(){return saleCart.reduce((s,x)=>s+x.price*x.qty,0)}
function renderCart(){
 const box=document.getElementById('saleCart');if(!box)return;
 box.innerHTML=saleCart.length?saleCart.map(x=>`<div class="cart-line"><div class="cart-line-info"><b>${esc(x.name)}</b><small>${money(x.price)} each</small></div><div class="qty-control"><button type="button" onclick="changeCartQty('${x.productId}',-1)">−</button><b>${x.qty}</b><button type="button" onclick="changeCartQty('${x.productId}',1)">+</button></div><strong>${money(x.price*x.qty)}</strong></div>`).join(''):'<div class="empty-state"><i data-lucide="shopping-cart"></i><b>Your cart is empty</b><span>Search or scan a product to add it.</span></div>';
 const total=cartTotal();document.getElementById('saleSubtotal').textContent=money(total);document.getElementById('saleTotal').textContent=money(total);
 document.getElementById('checkoutButton').disabled=!saleCart.length;
 icons();
}
function completeSale(e){
 e.preventDefault();if(!saleCart.length){toast('Add products before checkout');return}
 const d=db();
 for(const item of saleCart){const p=d.products.find(x=>x.id===item.productId);if(!p||Number(p.qty)<item.qty){toast('Stock changed for '+item.name+'. Please review the cart.');return}}
 const now=new Date(),sale={id:crypto.randomUUID(),receiptNo:'BT-'+now.getFullYear()+String(now.getMonth()+1).padStart(2,'0')+String(now.getDate()).padStart(2,'0')+'-'+String(now.getTime()).slice(-6),date:now.toISOString(),paymentMethod:document.getElementById('paymentMethod').value,items:saleCart.map(x=>({...x,lineTotal:x.price*x.qty})),subtotal:cartTotal(),total:cartTotal()};
 sale.items.forEach(item=>{const p=d.products.find(x=>x.id===item.productId);p.qty=Number(p.qty)-item.qty});
 d.sales=d.sales||[];d.sales.push(sale);save(d);
 saleCart=[];renderCart();document.getElementById('saleSuccess').hidden=false;document.getElementById('saleSuccess').innerHTML=`<div class="result-card"><span class="badge">Sale completed</span><h2>Payment recorded</h2><p class="muted">${esc(sale.receiptNo)} · ${new Date(sale.date).toLocaleString()}</p><div class="result-price">${money(sale.total)}</div><p class="muted">Payment: ${esc(sale.paymentMethod.toUpperCase())}</p><div class="form-actions"><button class="secondary-btn" onclick="printSale('${sale.id}')"><i data-lucide="printer"></i> Print receipt</button><a class="primary-btn" href="purchase-history.html">View history</a></div></div>`;
 toast('Sale completed and stock updated');icons();
}
function printSale(id){
 const s=db().sales.find(x=>x.id===id);if(!s)return;
 const w=window.open('','_blank','width=420,height=650');if(!w){toast('Allow pop-ups to print the receipt');return}
 w.document.write(`<!doctype html><html><head><title>Receipt ${esc(s.receiptNo)}</title><style>body{font:14px Arial;padding:24px;color:#222}h2{text-align:center}small{color:#555}.line{display:flex;justify-content:space-between;margin:10px 0}.total{font-size:20px;font-weight:bold;border-top:1px dashed;padding-top:12px}@media print{button{display:none}}</style></head><body><h2>Bafana Tuckshop</h2><p style="text-align:center">Gold Avenue Street, Platinum Village<br>Rustenburg, North West<br>073 824 2500 / 069 954 6073</p><hr><b>${esc(s.receiptNo)}</b><p>${new Date(s.date).toLocaleString()}<br>Payment: ${esc(s.paymentMethod.toUpperCase())}</p>${s.items.map(i=>`<div class="line"><span>${esc(i.name)} × ${i.qty}</span><b>${money(i.lineTotal)}</b></div>`).join('')}<div class="line total"><span>TOTAL</span><span>${money(s.total)}</span></div><p style="text-align:center">Thank you for shopping with us!</p><script>window.onload=()=>window.print()<\/script></body></html>`);w.document.close();
}
function renderHistory(){
 const q=(document.getElementById('historySearch')?.value||'').toLowerCase(),all=(db().sales||[]).slice().reverse(),list=all.filter(s=>(s.receiptNo+' '+s.paymentMethod+' '+s.items.map(i=>i.name).join(' ')).toLowerCase().includes(q));
 const total=all.reduce((sum,s)=>sum+Number(s.total),0);document.getElementById('historyCount').textContent=all.length+' transactions';document.getElementById('historyTotal').textContent=money(total);
 const box=document.getElementById('historyList');box.innerHTML=list.length?list.map(s=>`<details class="history-card"><summary><span><b>${esc(s.receiptNo)}</b><small>${new Date(s.date).toLocaleString()} · ${s.items.length} item types</small></span><span class="history-amount">${money(s.total)}<small>${esc(s.paymentMethod.toUpperCase())}</small></span></summary><div class="history-detail">${s.items.map(i=>`<div class="cart-line"><span>${esc(i.name)} × ${i.qty}</span><b>${money(i.lineTotal)}</b></div>`).join('')}<div class="history-total"><span>Total paid</span><b>${money(s.total)}</b></div><button class="secondary-btn" onclick="printSale('${s.id}')"><i data-lucide="printer"></i> Print receipt</button></div></details>`).join(''):'<div class="list-card empty-state"><i data-lucide="receipt-text"></i><b>No sales found</b><span>Completed sales will appear here.</span></div>';icons();
}
function setupHistory(){document.getElementById('historySearch')?.addEventListener('input',renderHistory);renderHistory()}

let saleScanner=null,saleScannerRunning=false,saleScanBusy=false;
async function startSaleCamera(){
 const status=document.getElementById('saleScanStatus');
 try{
  if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia)throw new Error('Camera access needs HTTPS or localhost and camera permission.');
  if(typeof window.Html5Qrcode!=='function')throw new Error('Barcode scanning library did not load. Check your internet connection.');
  if(saleScannerRunning)return;
  saleScanner=new Html5Qrcode('saleReader',{formatsToSupport:[Html5QrcodeSupportedFormats.EAN_13,Html5QrcodeSupportedFormats.EAN_8,Html5QrcodeSupportedFormats.UPC_A,Html5QrcodeSupportedFormats.UPC_E,Html5QrcodeSupportedFormats.CODE_128,Html5QrcodeSupportedFormats.CODE_39,Html5QrcodeSupportedFormats.ITF],verbose:false});
  await saleScanner.start({facingMode:'environment'},{fps:12,qrbox:{width:260,height:120},aspectRatio:1.777},code=>{
   if(saleScanBusy)return;saleScanBusy=true;
   const p=db().products.find(x=>String(x.barcode||'').trim()===String(code).trim());
   if(p){addToCart(p.id);status.textContent='Scanned '+code+' — '+p.name+' added to cart.'}
   else{status.textContent='Barcode '+code+' is not in your inventory.';toast('Product not found. Add it in Products first.')}
   stopSaleCamera();
  },()=>{});
  saleScannerRunning=true;status.textContent='Camera active. Hold a product barcode inside the frame.';
  document.getElementById('saleCameraButton').textContent='Stop camera';
 }catch(e){status.textContent=e.message;toast(e.message)}
}
async function stopSaleCamera(){
 if(saleScanner&&saleScannerRunning){try{await saleScanner.stop()}catch(e){}try{saleScanner.clear()}catch(e){}}
 saleScanner=null;saleScannerRunning=false;saleScanBusy=false;
 const b=document.getElementById('saleCameraButton');if(b)b.innerHTML='<i data-lucide="camera"></i> Scan product barcode';icons();
}

async function setupProduct(){
 const f=document.getElementById('productForm');if(!f)return;
 await dataReady;
 const id=new URLSearchParams(location.search).get('id'),old=id?db().products.find(p=>p.id===id):null;
 if(old){
  formHeading.textContent='Edit product';
  for(const [key,value] of Object.entries({productId:old.id,pName:old.name,pBarcode:old.barcode,pPrice:old.price,pCost:old.cost,pQty:old.qty,pLow:old.low,pExpiry:old.expiry,pCategory:old.category}))document.getElementById(key).value=value??'';
  if(old.image){imagePreview.src=old.image;imagePreview.hidden=false}
 }
 const code=new URLSearchParams(location.search).get('barcode');if(code)pBarcode.value=code;
 pImage.addEventListener('change',async event=>{if(event.target.files[0]){imagePreview.src=await dataURL(event.target.files[0]);imagePreview.hidden=false}});
 f.addEventListener('submit',async event=>{
  event.preventDefault();
  const data=db(),id=productId.value,existing=data.products.find(product=>product.id===id);
  let image=existing?.image||'';if(pImage.files[0])image=await dataURL(pImage.files[0]);
  const product={id:id||crypto.randomUUID(),name:pName.value.trim(),barcode:pBarcode.value.trim(),price:+pPrice.value,cost:+pCost.value||0,qty:+pQty.value,low:+pLow.value||0,expiry:pExpiry.value,category:pCategory.value,image};
  if(product.barcode&&data.products.some(item=>item.barcode===product.barcode&&item.id!==product.id)){toast('Barcode already assigned');return}
  if(existing)data.products=data.products.map(item=>item.id===id?product:item);else data.products.push(product);
  if(!await save(data))return;
  toast('Product saved');setTimeout(()=>location.href='products.html',450);
 });
}

async function setupCredit(){
 const form=creditForm;if(!form)return;
 await dataReady;
 creditCustomer.innerHTML=db().customers.map(customer=>`<option value="${customer.id}">${esc(customer.name)}</option>`).join('');
 form.addEventListener('submit',event=>{
  event.preventDefault();
  const data=db();data.credits.push({id:crypto.randomUUID(),customerId:creditCustomer.value,amount:+creditAmount.value,description:creditDescription.value,date:new Date().toISOString(),paid:false});
  save(data);form.reset();renderCredits();toast('Credit saved');
 });
}

function setupSettings(){
 const form=document.getElementById('settingsForm');if(!form)return;
 document.getElementById('migrateLegacyData').addEventListener('click',migrateLegacyData);
 document.getElementById('logout').addEventListener('click',async()=>{
  await fetch('/api/auth/logout',{method:'POST'});
  location.replace('login.html');
 });
 form.addEventListener('submit',event=>{
  event.preventDefault();
  const data=db();data.settings={name:sName.value,phone:sPhone.value,email:sEmail.value,address:sAddress.value};
  save(data);toast('Store details saved');
 });
}

async function migrateLegacyData(){
 const status=document.getElementById('migrationStatus');
 try{
  await dataReady;
  const oldData=localStorage.getItem('bafanaTuckshopDB_v1');
  if(!oldData){status.textContent='No previous browser data was found.';return}
  const data=JSON.parse(oldData);
  for(const key of ['products','customers','credits','entries','sales'])if(!Array.isArray(data[key]))data[key]=[];
  const oldSettings=JSON.parse(localStorage.getItem('bafanaStoreSettings')||'{}');
  data.settings=data.settings||oldSettings;
  if(!confirm('Import the existing records into the online shop? This can only be done once.'))return;
  const response=await fetch('/api/data/migrate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data})});
  const result=await response.json();
  if(!response.ok)throw new Error(result.error||'Import failed.');
  shopData={...shopData,...data};dataVersion=result.version;
  localStorage.removeItem('bafanaTuckshopDB_v1');localStorage.removeItem('bafanaStoreSettings');
  status.textContent='Existing records were imported and removed from this browser.';
 }catch(error){status.textContent=error.message}
}

async function completeSale(event){
 event.preventDefault();
 if(!saleCart.length){toast('Add products before checkout');return}
 const data=db();
 for(const item of saleCart){
  const product=data.products.find(candidate=>candidate.id===item.productId);
  if(!product||Number(product.qty)<item.qty){toast('Stock changed for '+item.name+'. Please review the cart.');return}
 }
 const now=new Date(),sale={id:crypto.randomUUID(),receiptNo:'BT-'+now.getFullYear()+String(now.getMonth()+1).padStart(2,'0')+String(now.getDate()).padStart(2,'0')+'-'+String(now.getTime()).slice(-6),date:now.toISOString(),paymentMethod:document.getElementById('paymentMethod').value,items:saleCart.map(item=>({...item,lineTotal:item.price*item.qty})),subtotal:cartTotal(),total:cartTotal()};
 sale.items.forEach(item=>{const product=data.products.find(candidate=>candidate.id===item.productId);product.qty=Number(product.qty)-item.qty});
 data.sales=data.sales||[];data.sales.push(sale);
 if(!await save(data))return;
 saleCart=[];renderCart();
 document.getElementById('saleSuccess').hidden=false;
 document.getElementById('saleSuccess').innerHTML=`<div class="result-card"><span class="badge">Sale completed</span><h2>Payment recorded</h2><p class="muted">${esc(sale.receiptNo)} · ${new Date(sale.date).toLocaleString()}</p><div class="result-price">${money(sale.total)}</div><p class="muted">Payment: ${esc(sale.paymentMethod.toUpperCase())}</p><div class="form-actions"><button class="secondary-btn" onclick="printSale('${sale.id}')"><i data-lucide="printer"></i> Print receipt</button><a class="primary-btn" href="purchase-history.html">View history</a></div></div>`;
 toast('Sale completed and stock updated');icons();
}

dataReady.then(()=>{
 if(document.getElementById('today'))renderDashboard();
 if(document.getElementById('productList'))renderProducts();
 if(document.getElementById('customerList'))renderCustomers();
 if(document.getElementById('creditList')){
  creditCustomer.innerHTML=db().customers.map(customer=>`<option value="${customer.id}">${esc(customer.name)}</option>`).join('');
  renderCredits();
 }
 if(document.getElementById('entryList'))renderBook();
 if(document.getElementById('bestList'))renderBest();
 if(document.getElementById('saleCart'))renderCart();
 if(document.getElementById('historyCount'))renderHistory();
});
