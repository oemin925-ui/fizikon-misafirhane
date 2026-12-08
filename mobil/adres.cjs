const HOME='https://fizikonmisafirhane.onrender.com/';
function allowed(value){try{const u=new URL(value);return u.origin===new URL(HOME).origin&&!u.username&&!u.password}catch{return false}}
module.exports={HOME,allowed};
