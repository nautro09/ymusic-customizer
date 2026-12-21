// Remember the actions registered by the web player, including the ones that
// have no visible button in the compact bar. Do not replace the site's queue.
if(window!==top||!/^https:\/\/music\.yandex\.(ru|by|kz|uz|com)$/.test(location.origin))return;
const mediaActions=Symbol.for('ymc.actions');
const ms=navigator.mediaSession;
if(ms?.setActionHandler&&!ms[mediaActions]){
  const register=ms.setActionHandler.bind(ms), actions=new Map();
  try{
    ms.setActionHandler=function(action,handler){
      const result=register(action,handler);
      if(['nexttrack','previoustrack','seekto','play','pause'].includes(action)){
        if(handler)actions.set(action,handler);else actions.delete(action);
      }
      return result;
    };
    Object.defineProperty(ms,mediaActions,{value:actions});
  }catch{ /* The visible playback controls remain usable. */ }
}
