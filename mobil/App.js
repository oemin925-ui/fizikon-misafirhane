import React,{useRef,useState,useEffect} from 'react';
import {View,Text,Pressable,ActivityIndicator,BackHandler,StyleSheet,Platform} from 'react-native';
import {SafeAreaProvider,SafeAreaView} from 'react-native-safe-area-context';
import {WebView} from 'react-native-webview';
const {HOME,allowed}=require('./adres.cjs');
export default function App(){
 const ref=useRef(null), back=useRef(false);
 const [key,reset]=useState(0),[error,fail]=useState(''),[loading,busy]=useState(true);
 function retry(){back.current=false;fail('');busy(true);reset(k=>k+1)}
 useEffect(()=>{if(Platform.OS!=='android')return;const sub=BackHandler.addEventListener('hardwareBackPress',()=>{if(!ref.current||!back.current)return false;ref.current.goBack();return true});return ()=>sub.remove()},[]);
 return <SafeAreaProvider><SafeAreaView style={s.screen}><View style={s.header}><Text style={s.title}>Fizikon Misafirhane</Text>{loading&&!error&&<ActivityIndicator color="#fff"/>}</View>
 {error?<View style={s.body}><Text style={s.msg}>{error}</Text><Pressable accessibilityRole="button" style={s.btn} onPress={retry}><Text style={s.title}>Tekrar dene</Text></Pressable></View>:
 <WebView ref={ref} key={key} source={{uri:HOME}} originWhitelist={['*']} onShouldStartLoadWithRequest={r=>allowed(r.url)} mixedContentMode="never" allowFileAccess={false} javaScriptCanOpenWindowsAutomatically={false} onOpenWindow={()=>{}} onNavigationStateChange={n=>{back.current=n.canGoBack}} onLoadStart={()=>busy(true)} onLoadEnd={()=>busy(false)} onError={()=>fail('Misafirhane sistemine ulaşılamadı. İnternet bağlantınızı kontrol edin.')} onHttpError={e=>{if(e.nativeEvent.statusCode>=500&&e.nativeEvent.url===HOME)fail('Sunucu şu anda yanıt veremiyor. Biraz sonra tekrar deneyin.')}}/>}</SafeAreaView></SafeAreaProvider>
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:'#fff'},header:{backgroundColor:'#124e53',padding:14,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},title:{fontSize:17,fontWeight:'600',color:'#fff'},body:{flex:1,padding:25,justifyContent:'center',alignItems:'center',gap:20},msg:{fontSize:17,textAlign:'center'},btn:{backgroundColor:'#124e53',padding:14,borderRadius:10}});
