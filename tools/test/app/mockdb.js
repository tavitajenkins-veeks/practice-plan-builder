// Fake claude.ai runtime: db (per-user, persisted to localStorage), user, downloads, sample
(function(){
  var KEY='mockdb'; function load(){try{return JSON.parse(localStorage.getItem(KEY))||{}}catch(e){return{}}} function save(d){localStorage.setItem(KEY,JSON.stringify(d))}
  function snapDoc(path){var d=load();return {id:path.split('/').pop(),exists:path in d,data:function(){return d[path]?JSON.parse(JSON.stringify(d[path])):undefined},metadata:{fromCache:false,hasPendingWrites:false}}}
  function docRef(path){ if(path.split('/').length%2) throw new TypeError('doc parity '+path);
    return {id:path.split('/').pop(),path:path,
      get:function(){return Promise.resolve(snapDoc(path))},
      set:function(o){return new Promise(function(r){setTimeout(function(){var d=load();d[path]=o;save(d);r()},5)})},
      delete:function(){var d=load();delete d[path];save(d);return Promise.resolve()},
      onSnapshot:function(n){var t=setTimeout(function(){n(snapDoc(path))},5);return function(){clearTimeout(t)}},
      collection:function(c){return collRef(path+'/'+c)}};}
  function collRef(path){ if(!(path.split('/').length%2)) throw new TypeError('coll parity '+path);
    function q(){var d=load(),pre=path+'/';var docs=Object.keys(d).filter(function(k){return k.indexOf(pre)===0&&k.slice(pre.length).indexOf('/')<0}).sort().map(snapDoc);return {docs:docs,size:docs.length,empty:!docs.length,metadata:{fromCache:false}}}
    return {path:path,doc:function(id){return docRef(path+'/'+id)},get:function(){return Promise.resolve(q())},onSnapshot:function(n){var t=setTimeout(function(){n(q())},5);return function(){clearTimeout(t)}}};}
  var db={doc:docRef,collection:collRef};
  var user={id:function(){return Promise.resolve('u_test1')},isOwner:function(){return Promise.resolve(true)}};
  window.__saved=[];
  var downloads={save:function(o){window.__saved.push({name:o.filename,size:o.data.size});return Promise.resolve()}};
  var sample={json:function(p){return Promise.resolve({phase:'Skill Stations',area:'Fielding (Infield)',name:'Backhand Footwork',details:'Test details.',suggestedMinutes:8,confidence:'high'})}};
  window.claude={use:function(n){return new Promise(function(r){setTimeout(function(){r({db:db,user:user,downloads:downloads,sample:sample}[n]||null)},20)})}};
})();
