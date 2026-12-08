const test=require('node:test'), assert=require('node:assert/strict'), {HOME,allowed}=require('./adres.cjs');
for(const url of [HOME,HOME+'giris?sonraki=/takvim'])test(url,()=>assert.equal(allowed(url),true));
for(const url of ['http://fizikonmisafirhane.onrender.com','https://fizikonmisafirhane.onrender.com.example.org','javascript:alert(1)','https://user@fizikonmisafirhane.onrender.com','about:blank'])test(url,()=>assert.equal(allowed(url),false));
