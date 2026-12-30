function phoneVariants(input){
  const digits=input.replace(/[ ()-]/g,'');
  const india=/^(?:\+91|0091|91|0)?([6-9]\d{9})$/.exec(digits);
  if(india){
    const n=india[1];
    return [n,'0'+n,'91'+n,'+91'+n,'0091'+n];
  }
  if(!/^\+?[1-9]\d{7,14}$/.test(digits) || digits.startsWith('+91'))return null;
  const n=digits.replace(/^\+/,'');
  return ['+'+n,n];
}

export function createLookup(env,request=fetch){
  const {SUPABASE_URL:url,SUPABASE_SECRET_KEY:key}=env;
  const attempts=new Map();
  return async function lookup(req,res){
    const reply=(status,data)=>{
      res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'private, no-store'});
      res.end(JSON.stringify(data));
    };
    if(req.method!=='POST')return reply(405,{error:'POST required.'});
    if(req.headers['content-type']?.split(';')[0]!=='application/json' ||
       req.headers['sec-fetch-site']==='cross-site')return reply(403,{error:'Use the ticket lookup form.'});
    if(!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) || !key?.startsWith('sb_secret_'))
      return reply(503,{error:'Ticket lookup needs Supabase settings.'});
    const now=Date.now();
    const ip=(env.VERCEL==='1' && req.headers['x-forwarded-for']?.split(',')[0].trim()) || req.socket?.remoteAddress || 'local';
    for(const [id,item] of attempts)if(item.until<=now)attempts.delete(id);
    if(!attempts.has(ip))attempts.set(ip,{until:now+60000,count:0});
    if(++attempts.get(ip).count>20)return reply(429,{error:'Too many lookups. Wait a minute and try again.'});
    const body=req.body;
    const employee=typeof body?.employee==='string'?body.employee.trim():'';
    const phone=typeof body?.phone==='string'?body.phone.trim():'';
    const direct=body && Object.hasOwn(body,'code');
    if(direct && (employee || phone || typeof body.code!=='string' || !/^[a-z0-9]{6}$/i.test(body.code)))
      return reply(400,{error:'Invalid ticket link. Search using your employee code or phone number.'});
    if(!direct && !employee && !phone)return reply(400,{error:'Enter your employee code or phone number.'});
    const endpoint=new URL('/rest/v1/registrations',url);
    endpoint.searchParams.set('select','name,checkin_code');
    endpoint.searchParams.set('limit','2');
    if(direct)endpoint.searchParams.set('checkin_code','eq.'+body.code.toUpperCase());
    if(employee){
      if(employee.length>50 || /[\x00-\x1f]/.test(employee))return reply(400,{error:'Check the employee code.'});
      // Never pass pattern characters from user input to a LIKE filter.
      endpoint.searchParams.set('employee_code',(/^[a-z0-9 -]+$/i.test(employee)?'ilike.':'eq.')+employee);
    }
    if(phone){
      const numbers=phoneVariants(phone);
      if(!numbers)return reply(400,{error:'Enter a valid mobile number. Include + and the country code for numbers outside India.'});
      endpoint.searchParams.set('phone','in.('+numbers.join(',')+')');
    }
    try{
      const response=await request(endpoint,{headers:{apikey:key},redirect:'error',signal:AbortSignal.timeout(10000)});
      if(!response.ok)throw Error();
      const rows=await response.json();
      if(!Array.isArray(rows))throw Error();
      if(!rows.length)return reply(404,{error:'No matching ticket. Check your details or try the other search option.'});
      if(rows.length>1){
        if(direct)throw Error();
        if(employee && phone)return reply(409,{error:'More than one ticket matches. Please contact the event team.'});
        return reply(409,{need:employee?'phone':'employee',error:'More than one ticket matches. Enter the other registration detail too.'});
      }
      const {name,checkin_code:code}=rows[0];
      if(direct && code!==body.code.toUpperCase())throw Error();
      if(typeof name!=='string'|| !name.trim() || !/^[A-Z0-9]{6}$/.test(code))throw Error();
      return reply(200,{name,code});
    }catch{
      return reply(503,{error:'Ticket lookup is temporarily unavailable. Try again shortly.'});
    }
  };
}
