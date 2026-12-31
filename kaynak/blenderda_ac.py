# Uretilen modelleri Blender'a aktarir: her birim, iskeleti ve agirliklariyla ayri bir nesne olur.
import math
import pickle
from pathlib import Path

import bpy
import numpy as np


def paint(name):
    """Kose renklerini, metalligi, puruzu, isimayi ve taraf rengini kullanan ortak malzeme."""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    surface = next(n for n in tree.nodes if n.type == "BSDF_PRINCIPLED")
    tone = tree.nodes.new("ShaderNodeAttribute")
    tone.attribute_name = "Renk"
    kind = tree.nodes.new("ShaderNodeAttribute")
    kind.attribute_name = "Yuzey"
    split = tree.nodes.new("ShaderNodeSeparateColor")
    team = tree.nodes.new("ShaderNodeObjectInfo")
    mix = tree.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    colours = [s for s in mix.inputs if s.type == "RGBA"]
    tree.links.new(kind.outputs["Color"], split.inputs[0])
    tree.links.new(kind.outputs["Alpha"], mix.inputs[0])
    tree.links.new(tone.outputs["Color"], colours[0])
    tree.links.new(team.outputs["Color"], colours[1])
    out = next(s for s in mix.outputs if s.type == "RGBA")
    tree.links.new(out, surface.inputs["Base Color"])
    tree.links.new(split.outputs[0], surface.inputs["Metallic"])
    tree.links.new(split.outputs[1], surface.inputs["Roughness"])
    tree.links.new(out, surface.inputs["Emission Color"])
    glow = tree.nodes.new("ShaderNodeMath")
    glow.operation = "MULTIPLY"
    glow.inputs[1].default_value = 4
    tree.links.new(split.outputs[2], glow.inputs[0])
    tree.links.new(glow.outputs[0], surface.inputs["Emission Strength"])
    return m


def bring(path, title, scene, collection, place, team=(1, 1, 1, 1)):
    item = pickle.load(open(path, "rb"))
    data = item["lods"][0] if "lods" in item else item["full"]
    scale = item["scale"]
    v, f = data["v"] * scale, data["f"]
    mesh = bpy.data.meshes.new(title)
    mesh.vertices.add(len(v))
    mesh.vertices.foreach_set("co", v.astype(np.float32).ravel())
    mesh.loops.add(len(f) * 3)
    mesh.loops.foreach_set("vertex_index", f.astype(np.int32).ravel())
    mesh.polygons.add(len(f))
    mesh.polygons.foreach_set("loop_start", np.arange(0, len(f) * 3, 3, dtype=np.int32))
    mesh.update(calc_edges=True)
    mesh.normals_split_custom_set_from_vertices(data["n"].astype(np.float32))
    for name, values in (("Renk", np.column_stack([np.clip(data["rgb"], 0, 1), np.ones(len(v))])), ("Yuzey", data["fx"])):
        layer = mesh.attributes.new(name, "FLOAT_COLOR", "POINT")
        layer.data.foreach_set("color", values.astype(np.float32).ravel())
    mesh.materials.append(paint("Karakter"))
    thing = bpy.data.objects.new(title, mesh)
    thing.color = team
    collection.objects.link(thing)
    if not item["joints"]:
        thing.location = place
        return thing
    frame = bpy.data.armatures.new(f"{title} iskelet")
    rig = bpy.data.objects.new(f"{title} iskelet", frame)
    collection.objects.link(rig)
    rig.location = place
    rig.show_in_front = True
    rig.hide_set(False)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    names, spots = [], []
    for name, parent, at, _ in item["joints"]:
        spot = np.array([at[0], -at[2], at[1]]) * scale
        bone = frame.edit_bones.new(name)
        bone.head = spot
        bone.tail = spot + np.array([0, 0, .07])
        names.append(bone.name)
        spots.append(spot)
        if parent >= 0:
            bone.parent = frame.edit_bones[names[parent]]
    # Kemik, tek cocuguna dogru uzanir.
    for i, (_, parent, _, _) in enumerate(item["joints"]):
        children = [k for k, row in enumerate(item["joints"]) if row[1] == i]
        if len(children) == 1 and np.linalg.norm(spots[children[0]] - spots[i]) > .02:
            frame.edit_bones[names[i]].tail = spots[children[0]]
    bpy.ops.object.mode_set(mode="OBJECT")
    for i, name in enumerate(names):
        group = thing.vertex_groups.new(name=name)
        share = np.where(data["bone"] == i, data["weight"], 0).sum(1)
        for level in np.unique(np.round(share[share > .01], 2)):
            group.add(np.nonzero(np.round(share, 2) == level)[0].tolist(), float(level), "REPLACE")
    thing.parent = rig
    bind = thing.modifiers.new("Iskelet", "ARMATURE")
    bind.object = rig
    rig.hide_set(True)
    return thing


def label(text, scene, collection, place, size=.16):
    curve = bpy.data.curves.new(text, "FONT")
    curve.body = text
    curve.size = size
    curve.align_x = "CENTER"
    sign = bpy.data.objects.new(f"Ad: {text}", curve)
    sign.location = place
    sign.rotation_euler = (math.radians(35), 0, 0)
    collection.objects.link(sign)
    return sign
