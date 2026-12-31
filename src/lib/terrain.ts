import {
  DoubleSide,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Texture,
  TextureLoader,
  WebGLRenderer,
} from 'three'

// The illustration and the height / stream channels share the same camera UVs.
// Elevation here is for the miniature only, never an input to the risk model.
export async function drawTerrain(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  signal: AbortSignal,
) {
  const relief = await new TextureLoader().loadAsync('/relief.webp')
  if (signal.aborted) {
    relief.dispose()
    return
  }
  const context = canvas.getContext('webgl2', {
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: true,
  })
  if (!context) {
    relief.dispose()
    return
  }
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  renderer.setClearColor(0x000000, 0)
  const scene = new Scene(),
    camera = new OrthographicCamera(-1, 1, 1, -1, 0.01, 10)
  const atlas = new Texture(image)
  atlas.needsUpdate = true
  const geo = new PlaneGeometry(2, 2, 192, 192)
  const material = new ShaderMaterial({
    transparent: true,
    side: DoubleSide,
    forceSinglePass: true,
    uniforms: { atlas: { value: atlas }, relief: { value: relief }, clock: { value: 0 } },
    vertexShader: `
      uniform sampler2D relief;
      varying vec2 locationUV;
      void main(){
        locationUV=uv;
        float height=texture2D(relief,uv).r;
        vec3 terrain=vec3(position.xy, (height-0.32)*0.34);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(terrain,1.0);
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      uniform sampler2D relief;
      uniform float clock;
      varying vec2 locationUV;
      void main(){
        vec2 uv=locationUV;
        vec4 land=texture2D(atlas,uv);
        if(land.a<0.025) discard;
        float water=texture2D(relief,uv).g;
        float wave=sin(uv.x*170.0-uv.y*85.0-clock*2.9+sin(uv.y*48.0-clock));
        float ripple=sin(uv.x*240.0+uv.y*319.0-clock*1.85);
        float gleam=smoothstep(0.48,1.0,wave*.72+ripple*.28)*water;
        land.rgb+=vec3(0.35,0.22,0.09)*gleam;
        gl_FragColor=land;
      }`,
  })
  const terrain = new Mesh(geo, material)
  scene.add(terrain)
  const surface = canvas.parentElement!
  let goalX = 0,
    goalY = 0,
    driftX = 0,
    driftY = 0,
    frame = 0,
    last = -100,
    visible = true
  const resize = () => {
    const w = surface.clientWidth,
      h = surface.clientHeight
    if (!w || !h) return
    const ratio = Math.min(window.devicePixelRatio * 1.45, 2.2, 1120 / w)
    renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(surface)
  const enter = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting
    if (visible && !frame) frame = requestAnimationFrame(paint)
  })
  enter.observe(surface)
  function paint(t: number) {
    frame = 0
    if (signal.aborted || !visible || context!.isContextLost()) return
    if (t - last > 32) {
      driftX += (goalX - driftX) * 0.052
      driftY += (goalY - driftY) * 0.052
      camera.position.set(0.112 * Math.sin(t / 3700) + driftX, 0.08 * Math.cos(t / 4800) + driftY, 3.9)
      camera.lookAt(0, 0, 0)
      material.uniforms.clock.value = t / 1000
      renderer.render(scene, camera)
      last = t
      if (!surface.classList.contains('has-webgl')) surface.classList.add('has-webgl')
    }
    frame = requestAnimationFrame(paint)
  }
  function point(e: PointerEvent) {
    if (e.pointerType === 'touch') return
    goalX = (e.clientX / innerWidth - 0.5) * 0.36
    goalY = (0.5 - e.clientY / innerHeight) * 0.25
  }
  window.addEventListener('pointermove', point, { passive: true, signal })
  canvas.addEventListener('webglcontextlost', () => surface.classList.remove('has-webgl'), { signal })
  signal.addEventListener(
    'abort',
    () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      enter.disconnect()
      surface.classList.remove('has-webgl')
      geo.dispose()
      material.dispose()
      atlas.dispose()
      relief.dispose()
      renderer.dispose()
    },
    { once: true },
  )
  resize()
  paint(performance.now())
}
