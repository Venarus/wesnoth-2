# Blender atolyesi. Uretilen ham modelleri Blender'a alir, savas durusuna sokar, Cycles ile gok isiginda pisirir
# (minyatur boyacilarinin tepeden puskurttugu astar gibi: ustler aydinlik, kivrimlar ve alt yuzler koyu), iskeletli nesne olarak dosyada birakir
# ve pisen rengi oyuna paketlenecek dosyaya geri yazar.
# Blender'in icinde calisir:  exec(open("kaynak/atolye.py").read());  hazirla();  isle(["spearman"], "ham klasor")
import math
import pickle
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Quaternion

SAHNE = "Atolye"


def dondur(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


TERS = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)  # oyunun eksenleri (y yukari) -> Blender (z yukari)


def donusumler(joints):
    """Her kemik icin baglama durusundan savas durusuna donus ve kayma (Blender eksenlerinde)."""
    world, binds = [], []
    for name, parent, at, q in joints:
        here = TERS @ np.array(at, float)
        local = TERS @ dondur(q) @ TERS.T
        if parent < 0:
            world.append((local, here))
        else:
            r, t = world[parent]
            world.append((r @ local, t + r @ (here - binds[parent])))
        binds.append(here)
    return world, binds


def durus(data, joints):
    """Koseleri kemik agirliklariyla durusa sokar."""
    if not joints:
        return data["v"], data["n"]
    world, binds = donusumler(joints)
    r = np.stack([w[0] for w in world])
    t = np.stack([w[1] - w[0] @ b for w, b in zip(world, binds)])
    bone, weight = data["bone"], data["weight"]
    bone = np.minimum(bone, len(joints) - 1)
    rr = (r[bone] * weight[:, :, None, None]).sum(1)
    tt = (t[bone] * weight[:, :, None]).sum(1)
    v = np.einsum("nij,nj->ni", rr, data["v"]) + tt
    n = np.einsum("nij,nj->ni", rr, data["n"])
    return v, n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)


def ag(name, v, n, f):
    mesh = bpy.data.meshes.new(name)
    mesh.vertices.add(len(v))
    mesh.vertices.foreach_set("co", np.asarray(v, np.float32).ravel())
    mesh.loops.add(len(f) * 3)
    mesh.loops.foreach_set("vertex_index", np.asarray(f, np.int32).ravel())
    mesh.polygons.add(len(f))
    mesh.polygons.foreach_set("loop_start", np.arange(0, len(f) * 3, 3, dtype=np.int32))
    mesh.update(calc_edges=True)
    mesh.normals_split_custom_set_from_vertices(np.asarray(n, np.float32))
    return mesh


def hazirla():
    """Pisirme sahnesi: renksiz astar, tepeden genis gok isigi, yerden hafif sicak yansima."""
    scene = bpy.data.scenes.get(SAHNE) or bpy.data.scenes.new(SAHNE)
    bpy.context.window.scene = scene
    for left in [o for o in scene.objects if o.name.startswith("pisen")]:
        bpy.data.objects.remove(left)
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = device.type == "OPTIX"
    scene.cycles.device = "GPU"
    scene.cycles.samples = 48
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 3
    world = bpy.data.worlds.get("Gok Isigi") or bpy.data.worlds.new("Gok Isigi")
    scene.world = world
    world.use_nodes = True
    tree = world.node_tree
    tree.nodes.clear()
    out = tree.nodes.new("ShaderNodeOutputWorld")
    back = tree.nodes.new("ShaderNodeBackground")
    ramp = tree.nodes.new("ShaderNodeValToRGB")
    place = tree.nodes.new("ShaderNodeTexCoord")
    split = tree.nodes.new("ShaderNodeSeparateXYZ")
    half = tree.nodes.new("ShaderNodeMath")
    half.operation = "MULTIPLY_ADD"
    half.inputs[1].default_value = half.inputs[2].default_value = .5
    tree.links.new(place.outputs["Generated"], split.inputs[0])
    tree.links.new(split.outputs["Z"], half.inputs[0])
    tree.links.new(half.outputs[0], ramp.inputs[0])
    tree.links.new(ramp.outputs[0], back.inputs[0])
    tree.links.new(back.outputs[0], out.inputs[0])
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0, (.10, .085, .075, 1)
    e[1].position, e[1].color = 1, (1.75, 1.75, 1.78, 1)
    for at, c in ((.47, (.20, .18, .17)), (.56, (.52, .52, .55)), (.78, (1.05, 1.06, 1.10))):
        new = e.new(at)
        new.color = (*c, 1)
    white = bpy.data.materials.get("Astar") or bpy.data.materials.new("Astar")
    white.use_nodes = True
    surface = next(n for n in white.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    surface.inputs["Base Color"].default_value = (.62, .62, .62, 1)
    surface.inputs["Roughness"].default_value = 1
    for name in ("Specular IOR Level", "Specular"):
        if name in surface.inputs:
            surface.inputs[name].default_value = 0
    floor = bpy.data.objects.get("Atolye Zemini")
    if not floor:
        mesh = bpy.data.meshes.new("Atolye Zemini")
        mesh.from_pydata([(-3, -3, 0), (3, -3, 0), (3, 3, 0), (-3, 3, 0)], [], [(0, 1, 2, 3)])
        mesh.materials.append(white)
        floor = bpy.data.objects.new("Atolye Zemini", mesh)
        scene.collection.objects.link(floor)
    return scene


def pisir(name, item):
    """Tek modelin kose basina isigi: 0 karanlik, 1 tam aydinlik."""
    scene = bpy.data.scenes[SAHNE]
    data = item["lods"][0] if "lods" in item else item["full"]
    v, n = durus(data, item["joints"])
    v = v * item["scale"]
    mesh = ag("pisen", v - [0, 0, min(0, v[:, 2].min())], n, data["f"])
    mesh.materials.append(bpy.data.materials["Astar"])
    layer = mesh.color_attributes.new("Isik", "FLOAT_COLOR", "POINT")
    mesh.color_attributes.active_color = layer
    thing = bpy.data.objects.new("pisen", mesh)
    scene.collection.objects.link(thing)
    layer_ = scene.view_layers[0]
    for other in scene.objects:
        if other is not thing:
            other.select_set(False, view_layer=layer_)
    thing.select_set(True, view_layer=layer_)
    layer_.objects.active = thing
    with bpy.context.temp_override(scene=scene, view_layer=layer_, object=thing, active_object=thing, selected_objects=[thing], selected_editable_objects=[thing]):
        bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, target="VERTEX_COLORS", use_clear=True, margin=0)
    out = np.zeros(len(mesh.vertices) * 4, np.float32)
    mesh.color_attributes["Isik"].data.foreach_get("color", out)
    bpy.data.objects.remove(thing)
    bpy.data.meshes.remove(mesh)
    return out.reshape(-1, 4)[:, :3]


def boya(data, light):
    """Pisen isik boyaya islenir: golgeler serin ve doygun, tepeler sicak ve acik; kenarlar hafif parlar."""
    key = light.mean(1)
    # Ince parcalarda kose kose sicramasin: uc kosenin ortalamasiyla yumusatilir.
    for _ in range(2):
        total, uses = np.zeros(len(key)), np.zeros(len(key))
        mean = key[data["f"]].mean(1)
        for i in range(3):
            np.add.at(total, data["f"][:, i], mean)
            np.add.at(uses, data["f"][:, i], 1)
        key = np.where(uses > 0, .45 * key + .55 * total / np.maximum(uses, 1), key)
    k = np.clip(key / .60, 0, 1.6)
    # Celik isigi yansitir: ince namlular gokyuzunu gormese de kararmaz.
    steel = np.clip((data["fx"][:, 0] - .25) / .3, 0, 1)
    floor = .13 + .42 * steel
    shade = np.clip(floor + (1 - floor) * k ** 1.08, .13, 1.42)[:, None]
    low = np.clip(.72 - k, 0, 1)[:, None]
    tint = 1 + low * (np.array([.96, .93, 1.03]) - 1) + np.clip(k - .9, 0, .6)[:, None] * np.array([.14, .09, .01])
    base = data["base"]
    grey = base @ np.array([.3, .59, .11])
    rich = np.clip(grey[:, None] + (base - grey[:, None]) * (1.06 + .22 * low), 0, 1)
    glowing = data["fx"][:, 2:3] > .1
    out = rich * shade * tint
    # Beyaz kumas gun isiginda patlamasin: parlak uc yumusak sikistirilir.
    out = np.where(out > .62, .62 + (1 - np.exp(-(out - .62) / .3)) * .3 * .8, out)
    return np.where(glowing, base, np.clip(out, 0, 1))


def isle(names, folder, again=True):
    folder = Path(folder)
    report = []
    for name in names:
        began = time.time()
        path = folder / f"{name}.pkl"
        item = pickle.load(open(path, "rb"))
        data = item["lods"][0] if "lods" in item else item["full"]
        if "base" not in data:
            continue
        light = data["light"] if "light" in data and not again else pisir(name, item)
        data["light"] = light
        data["rgb"] = boya(data, light)
        item["baked"] = True
        pickle.dump(item, open(path, "wb"))
        report.append((name, round(float(light.mean()), 3), round(time.time() - began, 2)))
    return report


# ---------------------------------------------------------------- sergi: dosyada kalan iskeletli, boyali, savas durusundaki modeller


def cila(name="Karakter"):
    """Kose renklerini (Renk) ve yuzeyi (Yuzey: maden, puruz, isima, taraf payi) kullanan ortak malzeme; blenderda_ac.py yuklu olmali."""
    return bpy.data.materials.get(name) or paint(name)


def sergile(path, title, collection, place, team):
    """Bir modeli iskeletiyle dosyaya koyar ve savas durusuna sokar. Renkler 8 bit saklanir, dosya kucuk kalir."""
    with open(path, "rb") as handle:
        item = pickle.load(handle)
    data = item["lods"][0] if "lods" in item else item["full"]
    scale = item["scale"]
    mesh = ag(title, data["v"] * scale, data["n"], data["f"])
    for name, values in (("Renk", np.column_stack([np.clip(data["rgb"], 0, 1) ** 2.2, np.ones(len(data["v"]))])), ("Yuzey", np.clip(data["fx"], 0, 1))):
        layer = mesh.color_attributes.new(name, "BYTE_COLOR", "POINT")
        layer.data.foreach_set("color", np.asarray(values, np.float32).ravel())
    mesh.materials.append(cila())
    thing = bpy.data.objects.new(title, mesh)
    thing.color = team
    collection.objects.link(thing)
    joints = item["joints"]
    if not joints:
        thing.location = place
        return thing
    frame = bpy.data.armatures.new(f"{title} iskelet")
    rig = bpy.data.objects.new(f"{title} iskelet", frame)
    collection.objects.link(rig)
    rig.location = place
    view = bpy.context.view_layer
    for other in view.objects.selected:
        other.select_set(False)
    view.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    names, spots = [], []
    for name, parent, at, _ in joints:
        spot = TERS @ np.array(at, float) * scale
        bone = frame.edit_bones.new(name)
        bone.head = spot
        bone.tail = spot + np.array([0, 0, .07])
        names.append(bone.name)
        spots.append(spot)
        if parent >= 0:
            bone.parent = frame.edit_bones[names[parent]]
    for i in range(len(joints)):
        children = [k for k, row in enumerate(joints) if row[1] == i]
        if len(children) == 1 and np.linalg.norm(spots[children[0]] - spots[i]) > .02:
            frame.edit_bones[names[i]].tail = spots[children[0]]
    bpy.ops.object.mode_set(mode="OBJECT")
    for i, name in enumerate(names):
        group = thing.vertex_groups.new(name=name)
        share = np.where(data["bone"] == i, data["weight"], 0).sum(1)
        for level in np.unique(np.round(share[share > .04], 1)):
            group.add(np.nonzero((np.round(share, 1) == level) & (share > .04))[0].tolist(), float(level), "REPLACE")
    thing.parent = rig
    bind = thing.modifiers.new("Iskelet", "ARMATURE")
    bind.object = rig
    for name, (_, _, _, q) in zip(names, joints):
        bone = rig.pose.bones[name]
        rest = bone.bone.matrix_local.to_3x3()
        turn = Matrix((TERS @ dondur(q) @ TERS.T).tolist())
        bone.matrix_basis = (rest.inverted() @ turn @ rest).to_4x4()
    rig.hide_set(True)
    return thing


def tabela(text, collection, place, size=.16):
    curve = bpy.data.curves.new(text, "FONT")
    curve.body = text
    curve.size = size
    curve.align_x = "CENTER"
    sign = bpy.data.objects.new(f"Ad: {text}", curve)
    sign.location = place
    sign.rotation_euler = (math.radians(35), 0, 0)
    collection.objects.link(sign)
