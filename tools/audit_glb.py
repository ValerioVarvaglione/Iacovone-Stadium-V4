#!/usr/bin/env python3
"""Report structural GLB metrics without guessing runtime performance."""
import json
import os
import struct
import sys
from collections import Counter

path = sys.argv[1]
with open(path, "rb") as file:
    magic, version, byte_length = struct.unpack("<4sII", file.read(12))
    json_length, chunk_type = struct.unpack("<I4s", file.read(8))
    if magic != b"glTF" or version != 2 or chunk_type != b"JSON":
        raise SystemExit("Expected GLB 2.0")
    gltf = json.loads(file.read(json_length))

accessors = gltf.get("accessors", [])
meshes = gltf.get("meshes", [])
nodes = gltf.get("nodes", [])
materials = gltf.get("materials", [])
lights = gltf.get("extensions", {}).get("KHR_lights_punctual", {}).get("lights", [])
primitive_count = 0
vertices = 0
triangles = 0
for mesh in meshes:
    for primitive in mesh.get("primitives", []):
        primitive_count += 1
        mode = primitive.get("mode", 4)
        position_accessor = primitive.get("attributes", {}).get("POSITION")
        if position_accessor is not None:
            vertices += accessors[position_accessor]["count"]
        count = accessors[primitive["indices"]]["count"] if "indices" in primitive else accessors[position_accessor]["count"]
        if mode == 4:
            triangles += count // 3
        elif mode == 5:
            triangles += max(0, count - 2)

by_prefix = Counter()
for node in nodes:
    name = node.get("name", "")
    by_prefix[name.split("_", 1)[0]] += 1
report = {
    "file": path,
    "bytes": os.path.getsize(path),
    "nodes": len(nodes),
    "mesh_nodes": sum("mesh" in node for node in nodes),
    "meshes": len(meshes),
    "primitives": primitive_count,
    "accessor_vertices": vertices,
    "triangles": triangles,
    "materials": len(materials),
    "textures": len(gltf.get("textures", [])),
    "images": len(gltf.get("images", [])),
    "glb_lights": len(lights),
    "glb_cameras": len(gltf.get("cameras", [])),
    "extensions_used": gltf.get("extensionsUsed", []),
    "nodes_by_prefix": dict(by_prefix),
    "seat_mesh_nodes": sum("_ROW_" in node.get("name", "") for node in nodes),
}
print(json.dumps(report, indent=2))
