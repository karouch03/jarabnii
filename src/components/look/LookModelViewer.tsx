'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function LookModelViewer({ url, label, errorLabel }: {
  url: string; label: string; errorLabel: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    setFailed(false);
    let disposed = false;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFailed(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    element.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.01, 100);
    camera.position.set(0, 0.6, 3);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 0.7;
    controls.maxDistance = 8;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9c958a, 2.1));
    const light = new THREE.DirectionalLight(0xffffff, 2.4);
    light.position.set(3, 5, 4);
    scene.add(light);
    const release = (object: THREE.Object3D) => {
      object.traverse((child) => {
        if (!(child instanceof THREE.Mesh)) return;
        child.geometry.dispose();
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) {
          for (const value of Object.values(material)) if (value instanceof THREE.Texture) value.dispose();
          material.dispose();
        }
      });
    };
    let model: THREE.Object3D | undefined;
    new GLTFLoader().load(url, (gltf) => {
      if (disposed) { release(gltf.scene); return; }
      model = gltf.scene;
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const scale = 1.8 / Math.max(size.x, size.y, size.z, 0.001);
      const wrapper = new THREE.Group();
      model.position.sub(center);
      wrapper.add(model);
      wrapper.scale.setScalar(scale);
      scene.add(wrapper);
    }, undefined, () => { if (!disposed) setFailed(true); });
    const resize = () => {
      const width = Math.max(1, element.clientWidth);
      const height = Math.max(1, element.clientHeight);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();
    let frame = 0;
    const render = () => {
      frame = requestAnimationFrame(render);
      controls.update();
      renderer.render(scene, camera);
    };
    render();
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      if (model) release(model);
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [url]);
  return <div className="relative w-full h-full" role="img" aria-label={label}>
    <div ref={host} className="w-full h-full" />
    {failed && <p className="absolute inset-0 grid place-items-center p-6 text-center bg-[#efebe3]">{errorLabel}</p>}
  </div>;
}
