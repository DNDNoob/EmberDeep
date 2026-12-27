// three's renderer.compileAsync, made to finish when a material goes away while it waits. three polls
// properties.get(material).currentProgram.isReady() from a timer; a material disposed meanwhile (a door room left halfway, a person's
// model swapped once their files arrive) has no current program, so it throws from the timer and the promise never settles.

/** Replace compileAsync on this renderer: same signature and KHR_parallel_shader_compile behavior, but a material with no program is done. */
export function tolerantCompile(renderer){
  renderer.compileAsync=function(scene,camera,targetScene=null){
    const materials=renderer.compile(scene,camera,targetScene);
    return new Promise(resolve=>{
      const check=()=>{
        for(const m of materials){const program=renderer.properties.get(m).currentProgram;if(!program||program.isReady())materials.delete(m)}
        if(!materials.size){resolve(scene);return}
        setTimeout(check,10);
      };
      // without the extension asking blocks, so give the driver a moment first
      if(renderer.extensions.get('KHR_parallel_shader_compile')!==null)check();else setTimeout(check,10);
    });
  };
  return renderer;
}
