import * as THREE from 'three';

// Preserve local coordinates, surface materials and visibility boundaries.
export function batchExterior(scene: THREE.Scene) {
  const visit = (root: THREE.Object3D) => {
    if (['pedestrian_network', 'campus_weather_master'].includes(root.name)) return;
    const sets = new Map<string, THREE.Mesh[]>();
    for (const child of root.children) {
      if (child.children.length) visit(child);
      if (!(child instanceof THREE.Mesh) || child.children.length || child.name ||
          Array.isArray(child.material) ||
          child.material.transparent || !child.visible || child.scale.x * child.scale.y * child.scale.z <= 0) continue;
      const geo = child.geometry;
      const shape = geo instanceof THREE.BoxGeometry ? 'box'
        : geo instanceof THREE.PlaneGeometry && geo.parameters.widthSegments === 1 && geo.parameters.heightSegments === 1 ? 'plane'
        : geo instanceof THREE.CylinderGeometry && root.name.startsWith('parking_bike') ? JSON.stringify(geo.parameters) : null;
      if (!shape) continue;
      const key = [shape,child.material.uuid,child.castShadow,child.receiveShadow,child.renderOrder].join('/');
      if (!sets.has(key)) sets.set(key, []);
      sets.get(key)!.push(child);
    }
    for (const boxes of sets.values()) {
      if (boxes.length < 4) continue;
      const first = boxes[0];
      const template = first.geometry instanceof THREE.BoxGeometry ? new THREE.BoxGeometry()
        : first.geometry instanceof THREE.PlaneGeometry ? new THREE.PlaneGeometry() : first.geometry;
      const batch = new THREE.InstancedMesh(template, first.material, boxes.length);
      batch.castShadow = first.castShadow;
      batch.receiveShadow = first.receiveShadow;
      batch.renderOrder = first.renderOrder;
      const scale = new THREE.Vector3();
      const matrix = new THREE.Matrix4();
      boxes.forEach((box, index) => {
        const {width,height,depth} = box.geometry instanceof THREE.CylinderGeometry
          ? {width:1,height:1,depth:1} : (box.geometry as THREE.BoxGeometry).parameters;
        box.updateMatrix();
        batch.setMatrixAt(index, matrix.copy(box.matrix).scale(scale.set(width,height,depth ?? 1)));
        root.remove(box);
      });
      root.add(batch);
    }
  };
  visit(scene);
}

export function disposeScene(scene: THREE.Scene) {
  const resources = new Set<{dispose(): void}>();
  scene.traverse(obj => {
    if (obj instanceof THREE.Light || obj instanceof THREE.InstancedMesh) resources.add(obj);
    if ('geometry' in obj && obj.geometry instanceof THREE.BufferGeometry) resources.add(obj.geometry);
    if ('material' in obj) {
      for (const material of [obj.material].flat()) {
        if (!(material instanceof THREE.Material)) continue;
        resources.add(material);
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) resources.add(value);
      }
    }
  });
  resources.forEach(resource => resource.dispose());
}
