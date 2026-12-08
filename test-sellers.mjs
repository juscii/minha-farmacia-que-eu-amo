// Testa a área do lojista no servidor: cada farmácia só vê e mexe na própria.
import { onRequest } from "./functions/api/admin.js";
import { sha256 } from "./functions/api/_lib.js";
const t1 = "1".repeat(64), t2 = "2".repeat(64);
const S = { users:[{id:1,email:"dono@x.com"},{id:2,email:"loja@abaete.com"}],
  sessions:[{token_hash:await sha256(t1),user_id:1,expires_at:9e12},{token_hash:await sha256(t2),user_id:2,expires_at:9e12}],
  sellers:[{email_key:"loja@abaete.com",farm:"aba"}],
  orders:[{id:"FM1",user_id:2,data:JSON.stringify({itens:[{n:"Fralda",f:"Farmácia Abaeté",fid:"aba"}],nome:"Ana"}),total:54.9,status:"preparando",created_at:1},
          {id:"FM2",user_id:1,data:JSON.stringify({itens:[{n:"Vitaminas",f:"Farmácia VIP",fid:"vip"}],nome:"Beto"}),total:58,status:"preparando",created_at:2}],
  coupons:[{code:"ABAETE10",data:JSON.stringify({n:"Abaeté",pct:10,f:"aba"}),target:"*"},{code:"VIP20",data:JSON.stringify({n:"VIP",pct:20,f:"vip"}),target:"*"}] };
const env = { DB: { prepare(q){ let b=[]; const api={ bind(...v){b=v;return api},
  async first(){ if(q.startsWith("SELECT u.id,u.email")) { const s=S.sessions.find(x=>x.token_hash===b[0]&&x.expires_at>b[1]); const u=s&&S.users.find(u=>u.id===s.user_id); return u?{id:u.id,email:u.email}:null }
      if(q.startsWith("SELECT farm FROM sellers")) return S.sellers.find(s=>s.email_key===b[0])||null;
      if(q.startsWith("SELECT data FROM orders")) return S.orders.find(o=>o.id===b[0])||null;
      if(q.startsWith("SELECT data FROM coupons")) return S.coupons.find(c=>c.code===b[0])||null;
      return null },
  async all(){ if(q.startsWith("SELECT o.id,o.data")) return {results:S.orders.map(o=>({...o,email:S.users.find(u=>u.id===o.user_id).email}))};
      if(q.startsWith("SELECT code,data,target")) return {results:S.coupons};
      if(q.startsWith("SELECT email_key")) return {results:S.sellers};
      return {results:[]} },
  async run(){ if(q.startsWith("UPDATE orders")) S.orders.find(o=>o.id===b[2]).status=b[0];
      if(q.startsWith("INSERT OR REPLACE INTO coupons")) S.coupons.push({code:b[0],data:b[1],target:b[2]});
      if(q.startsWith("INSERT OR REPLACE INTO sellers")) S.sellers.push({email_key:b[0],farm:b[1]});
      return {} } }; return api } }, ADMIN_EMAIL:"dono@x.com" };
const req = (tok,m,t,body) => new Request("https://x/api/admin"+(t?"?t="+t:""),{method:m,headers:{Cookie:"__Host-farma_s="+tok},body:body?JSON.stringify(body):undefined});
console.log("LOJISTA whoami:",JSON.stringify(await (await onRequest({request:req(t2,"GET","whoami"),env})).json()));
const g = await (await onRequest({request:req(t2,"GET"),env})).json();
console.log("LOJISTA pedidos:",g.orders.map(o=>o.id).join(","),"| cupons:",g.coupons.map(c=>c.code).join(","),"| sellers?",!!g.sellers);
const a = await (await onRequest({request:req(t1,"GET"),env})).json();
console.log("DONO pedidos:",a.orders.map(o=>o.id).join(","),"| cupons:",a.coupons.map(c=>c.code).join(","),"| sellers:",JSON.stringify(a.sellers));
console.log("LOJISTA mexe em pedido da VIP:",(await onRequest({request:req(t2,"POST","status",{id:"FM2",status:"entregue"}),env})).status);
const ok = await onRequest({request:req(t2,"POST","status",{id:"FM1",status:"caminho"}),env});
console.log("LOJISTA muda o próprio:",ok.status,"->",S.orders.find(o=>o.id==="FM1").status);
await onRequest({request:req(t2,"POST","coupon",{code:"NOVO5",pct:5,n:"Abaeté"}),env});
console.log("Cupom criado pelo lojista aponta para:",JSON.parse(S.coupons.find(c=>c.code==="NOVO5").data).f);
console.log("LOJISTA tenta dar acesso a outro:",(await onRequest({request:req(t2,"POST","seller",{email:"x@y.com",farm:"vip"}),env})).status);
