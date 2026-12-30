# Yeni irklarin modelleri. Blender icinde, Vector'un "make" yardimcisiyla calisir.
# Her birim eklemlidir: kok > body > head, armL, armR, wingL, wingR, tail; bacaklar koke bagli.
import math
import random

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

# ad: (renk, puruzluluk, metal, parlama)
PALETTE = {
    "Team": ("#c62828", 0.75, 0.0, 0), "skin": ("#e0a37e", 0.7, 0.0, 0), "elfskin": ("#f0c9a4", 0.7, 0.0, 0),
    "deadskin": ("#8d9a78", 0.85, 0.0, 0), "ghoulskin": ("#9c8f86", 0.85, 0.0, 0), "merskin": ("#5fa39b", 0.6, 0.0, 0),
    "merscale": ("#2f7f86", 0.5, 0.0, 0), "linen": ("#cfc2a0", 0.9, 0.0, 0), "greencloth": ("#4f6b3a", 0.9, 0.0, 0),
    "leafcloth": ("#5d8a3a", 0.9, 0.0, 0), "darkcloth": ("#2f2b33", 0.9, 0.0, 0), "ragcloth": ("#5f5344", 0.95, 0.0, 0),
    "purplecloth": ("#46305c", 0.9, 0.0, 0), "leather": ("#7a4b2a", 0.8, 0.0, 0), "leather_dark": ("#46301f", 0.85, 0.0, 0),
    "steel": ("#b9c2cc", 0.35, 0.55, 0), "darksteel": ("#5a616b", 0.45, 0.5, 0), "rust": ("#7d5a45", 0.6, 0.35, 0),
    "gold": ("#e2b13c", 0.35, 0.55, 0), "wood": ("#8a5a33", 0.85, 0.0, 0), "wood_dark": ("#573720", 0.9, 0.0, 0),
    "bark": ("#5f4129", 0.95, 0.0, 0), "leaf": ("#5b9a3c", 0.95, 0.0, 0), "leaf_light": ("#7db64a", 0.95, 0.0, 0),
    "blond": ("#e6c15c", 0.9, 0.0, 0), "hair": ("#6b3f1d", 0.9, 0.0, 0), "hair_black": ("#1d1a1c", 0.8, 0.0, 0),
    "redbeard": ("#b4541f", 0.9, 0.0, 0), "beard": ("#e8e6e0", 0.9, 0.0, 0), "bone": ("#ece2c4", 0.7, 0.0, 0),
    "bone_dark": ("#b9ab86", 0.8, 0.0, 0), "eye": ("#15110f", 0.3, 0.0, 0), "redeye": ("#ff4a1c", 0.4, 0.0, 2),
    "blueeye": ("#6fd8ff", 0.4, 0.0, 3), "greenglow": ("#8dff5a", 0.4, 0.0, 3), "ghostglow": ("#a9c4f5", 0.6, 0.0, 0.45),
    "ghostdark": ("#6d7fc0", 0.6, 0.0, 0.3), "string": ("#efe6cf", 0.8, 0.0, 0), "horse_white": ("#e6e0d4", 0.7, 0.0, 0),
    "mane_grey": ("#9a948c", 0.85, 0.0, 0), "horse_dark": ("#3a2417", 0.85, 0.0, 0), "batfur": ("#4a3640", 0.95, 0.0, 0),
    "batwing": ("#6e4250", 0.8, 0.0, 0), "feather": ("#a97c45", 0.9, 0.0, 0), "feather_light": ("#eadfc4", 0.9, 0.0, 0),
    "drake": ("#b5502a", 0.65, 0.0, 0), "drake_green": ("#4f8a52", 0.65, 0.0, 0), "drake_blue": ("#4a6fa5", 0.65, 0.0, 0),
    "drake_gold": ("#c98b2b", 0.6, 0.0, 0), "drakebelly": ("#e3b878", 0.75, 0.0, 0), "membrane": ("#d9803f", 0.75, 0.0, 0),
    "saurian": ("#5f9a6a", 0.7, 0.0, 0), "saurian_light": ("#c7cf8f", 0.75, 0.0, 0), "horse": ("#8c5a34", 0.7, 0.0, 0),
    "rock": ("#8b8780", 0.95, 0.0, 0), "cactus": ("#5b8f4c", 0.9, 0.0, 0), "palm": ("#6aa544", 0.9, 0.0, 0),
    "snow": ("#f2f6fa", 0.7, 0.0, 0), "pine": ("#2f6b3c", 0.95, 0.0, 0), "gem": ("#59e0ff", 0.2, 0.0, 2),
}


def palette(name):
    colour, roughness, metallic, glow = PALETTE[name]
    return make.material(name, colour, roughness=roughness, metallic=metallic, glow=glow)


def basis_along(direction):
    z_axis = Vector(direction).normalized()
    reference = Vector((1, 0, 0)) if abs(z_axis.x) < 0.9 else Vector((0, 1, 0))
    x_axis = (reference - z_axis * reference.dot(z_axis)).normalized()
    return Matrix((x_axis, z_axis.cross(x_axis), z_axis)).transposed().to_4x4()


class Shape:
    """Tek bir ag olacak ilkel parcalar."""

    def __init__(self):
        self.parts = []

    def box(self, size, at, mat, rot=(0, 0, 0), taper=1.0, bevel=0.015):
        matrix = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4()
        self.parts.append(("box", matrix, size, taper, bevel, mat))

    def beam(self, start, end, width, depth, mat, end_scale=1.0, bevel=0.0):
        start, end = Vector(start), Vector(end)
        matrix = Matrix.Translation((start + end) / 2) @ basis_along(end - start)
        self.parts.append(("box", matrix, (width, depth, (end - start).length), end_scale, bevel, mat))

    def tube(self, start, end, r1, r2, mat, sides=7, smooth=False):
        start, end = Vector(start), Vector(end)
        matrix = Matrix.Translation((start + end) / 2) @ basis_along(end - start)
        self.parts.append(("tube", matrix, (r1, r2, (end - start).length), sides, smooth, mat))

    def ball(self, radius, at, mat, scale=(1, 1, 1), detail=2, smooth=True, dent=0.0):
        matrix = Matrix.Translation(at) @ Matrix.Diagonal((*scale, 1))
        self.parts.append(("ball", matrix, radius, detail, smooth, dent, mat))

    def sheet(self, points, mat, thickness=0.014):
        """Kanat zari: noktalardan yelpaze yuzey, iki yuzlu."""
        self.parts.append(("sheet", Matrix.Identity(4), [Vector(p) for p in points], thickness, mat))

    def material_names(self):
        return list(dict.fromkeys(part[-1] for part in self.parts))

    def build(self, bm):
        names = self.material_names()
        noise = random.Random(5)
        for kind, matrix, *spec, mat in self.parts:
            smooth, bevel = False, 0
            if kind == "box":
                size, taper, bevel = spec
                verts = bmesh.ops.create_cube(bm, size=1.0)["verts"]
                for vert in verts:
                    scale = taper if vert.co.z > 0 else 1.0
                    vert.co = Vector((vert.co.x * size[0] * scale, vert.co.y * size[1] * scale, vert.co.z * size[2]))
            elif kind == "tube":
                (r1, r2, length), sides, smooth = spec
                verts = bmesh.ops.create_cone(bm, cap_ends=True, segments=sides, radius1=max(r1, 0.0005),
                                              radius2=max(r2, 0.0005), depth=length)["verts"]
            elif kind == "ball":
                radius, detail, smooth, dent = spec
                verts = bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=radius)["verts"]
                for vert in verts:
                    vert.co *= 1 + noise.uniform(-dent, dent)
            else:
                points, thickness = spec
                normal = (points[1] - points[0]).cross(points[2] - points[0]).normalized() * thickness / 2
                verts = []
                for sign in (1, -1):
                    ring = [bm.verts.new(p + normal * sign) for p in points]
                    verts += ring
                    for i in range(1, len(ring) - 1):
                        order = (ring[0], ring[i], ring[i + 1]) if sign > 0 else (ring[0], ring[i + 1], ring[i])
                        bm.faces.new(order)
            faces = {face for vert in verts for face in vert.link_faces}
            edges = {edge for vert in verts for edge in vert.link_edges}
            for face in faces:
                face.material_index = names.index(mat)
                face.smooth = smooth
            bmesh.ops.transform(bm, matrix=matrix, verts=verts)
            if bevel:
                bmesh.ops.bevel(bm, geom=list(edges), offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)


def add_shape(name, shape, location=(0, 0, 0), parent=None, collection="Birimler"):
    obj = make.mesh(name, shape.build, location=location, parent=parent, collection=collection)
    indices = [polygon.material_index for polygon in obj.data.polygons]
    obj.data.materials.clear()
    for mat_name in shape.material_names():
        obj.data.materials.append(palette(mat_name))
    obj.data.polygons.foreach_set("material_index", indices)
    obj.data.update()
    return obj


def add_root(name, location):
    root = bpy.data.objects.new(name, None)
    root.empty_display_size = 0.2
    root.location = location
    bpy.data.collections["Birimler"].objects.link(root)
    return root


HAND = Vector((0.0, -0.21, -0.13))
SIDES = ((1, "armL"), (-1, "armR"))


def along(direction, distance, origin=HAND):
    return Vector(origin) + Vector(direction).normalized() * distance


def shapes(*names):
    return {name: Shape() for name in names}


def elite_shoulders(elite, bulk, mat="gold", spike=True):
    for side in (-1, 1):
        elite.ball(0.11, (side * 0.255 * bulk, 0, 0.375), mat, scale=(1, 1.05, 0.72), detail=1, smooth=False)
        if spike:
            elite.tube((side * 0.27 * bulk, 0, 0.42), (side * 0.36 * bulk, 0, 0.54), 0.03, 0.002, mat, sides=5)


def humanoid(skin="skin", cloth="linen", sleeve=None, pants="leather_dark", boots="leather", bulk=1.0, limb=1.0,
             tabard=True, eyes="eye", elite="gold"):
    sleeve = sleeve or cloth
    p = shapes("body", "head", "armL", "armR", "legL", "legR", "elite")
    body, b = p["body"], bulk
    body.box((0.32 * b, 0.21 * b, 0.16), (0, 0, 0.02), pants, bevel=0.02)
    body.box((0.34 * b, 0.23 * b, 0.34), (0, 0, 0.25), cloth, taper=1.18, bevel=0.035)
    body.box((0.37 * b, 0.26 * b, 0.05), (0, 0, 0.09), "leather")
    body.tube((0, 0, 0.38), (0, -0.01, 0.5), 0.07 * b, 0.06 * b, skin)
    if tabard:
        body.box((0.2 * b, 0.025, 0.46), (0, -0.142 * b, 0.15), "Team", rot=(0.05, 0, 0), bevel=0.006)
        body.box((0.24 * b, 0.025, 0.46), (0, 0.142 * b, 0.15), "Team", rot=(-0.05, 0, 0), bevel=0.006)
        body.box((0.075, 0.03, 0.06), (0, -0.165 * b, 0.09), "gold", bevel=0.008)
    head = p["head"]
    head.ball(0.15, (0, 0, 0.13), skin, scale=(0.92, 0.96, 1.06))
    head.box((0.035, 0.05, 0.05), (0, -0.15, 0.11), skin, bevel=0.01)
    for side in (-1, 1):
        head.ball(0.021, (side * 0.056, -0.132, 0.155), eyes, detail=1)
    for side, key in SIDES:
        arm, elbow = p[key], (side * 0.045, 0.02, -0.17)
        arm.ball(0.088 * limb, (0, 0, 0), sleeve)
        arm.tube((0, 0, 0), elbow, 0.07 * limb, 0.058 * limb, sleeve)
        arm.tube(elbow, HAND, 0.058 * limb, 0.048 * limb, skin)
        arm.ball(0.06 * limb, HAND, skin, detail=1)
    for key in ("legL", "legR"):
        leg = p[key]
        leg.beam((0, 0, 0.03), (0, 0, -0.26), 0.145 * b, 0.165 * b, pants, end_scale=0.85, bevel=0.02)
        leg.box((0.145, 0.16, 0.16), (0, 0, -0.28), boots, bevel=0.02)
        leg.box((0.15, 0.24, 0.08), (0, -0.035, -0.38), boots, bevel=0.02)
    elite_shoulders(p["elite"], b, elite)
    p["bulk"] = b
    return p


def finish(name, p, location, hip=0.42, parent=None, leg_scale=1.0, neck=0.46):
    b = p["bulk"]
    root = parent or add_root(name, location)
    body = add_shape(f"{name}_body", p["body"], (0, 0, hip), root)
    spots = {
        "head": (0, 0, neck), "armL": (0.255 * b, 0, 0.36), "armR": (-0.255 * b, 0, 0.36), "elite": (0, 0, 0),
        "wingL": (0.12 * b, 0.13 * b, 0.34), "wingR": (-0.12 * b, 0.13 * b, 0.34), "tail": (0, 0.1 * b, 0),
    }
    for key, spot in spots.items():
        if key in p:
            add_shape(f"{name}_{key}", p[key], p.get(f"{key}_at", spot), body)
    leg_parent = body if parent else root
    for side, key in ((1, "legL"), (-1, "legR")):
        if key in p:
            leg = add_shape(f"{name}_{key}", p[key], (side * 0.095 * b, 0, 0 if parent else hip), leg_parent)
            leg.scale = (1, 1, leg_scale)
    return root


# ------------------------------------------------------------------ silahlar

def add_sword(arm, length=0.55, metal="steel", width=0.07, tilt=0.45, guard="gold"):
    d = (0, -tilt, 1)
    arm.tube(along(d, -0.09), along(d, 0.08), 0.018, 0.018, "leather_dark", sides=6)
    arm.box((0.05, 0.19, 0.03), along(d, 0.085), guard, rot=(math.atan(tilt), 0, 0), bevel=0.006)
    arm.beam(along(d, 0.09), along(d, 0.09 + length * 0.8), 0.022, width, metal, end_scale=0.85)
    arm.beam(along(d, 0.09 + length * 0.8), along(d, 0.09 + length), 0.019, width * 0.85, metal, end_scale=0.08)


def add_spear(arm, reach=0.78, tail=0.5, metal="steel", prongs=1):
    d = (0, -0.22, 1)
    arm.tube(along(d, -tail + 0.2), along(d, reach), 0.019, 0.017, "wood", sides=6)
    for i in range(prongs):
        shift = Vector(((i - (prongs - 1) / 2) * 0.09, 0, 0))
        arm.beam(along(d, reach) + shift, along(d, reach + 0.08) + shift, 0.026, 0.045, metal, end_scale=1.6)
        arm.beam(along(d, reach + 0.08) + shift, along(d, reach + 0.24) + shift, 0.04, 0.07, metal, end_scale=0.05)
    if prongs > 1:
        arm.box((0.24, 0.03, 0.03), along(d, reach), metal, bevel=0)


def add_axe(arm, length=0.5, double=False, blade="steel"):
    d = (0, -0.35, 1)
    arm.tube(along(d, -0.16), along(d, length), 0.022, 0.02, "wood_dark", sides=6)
    top = along(d, length - 0.07)
    for sign in ((-1, 1) if double else (-1,)):
        arm.beam(top, top + Vector((0, sign * 0.17, -0.06 * sign)), 0.03, 0.1, blade, end_scale=2.3)


def add_bow(arm, size=0.42, wood="wood"):
    points = [HAND + Vector((0, 0.17 * t * t - 0.02, size * t)) for t in (-1, -0.7, -0.35, 0, 0.35, 0.7, 1)]
    for first, second in zip(points, points[1:]):
        arm.tube(first, second, 0.02, 0.02, wood, sides=6)
    arm.tube(points[0], points[-1], 0.005, 0.005, "string", sides=4)


def add_quiver(body, bulk=1.0):
    body.tube((-0.09, 0.2 * bulk, 0.02), (0.1, 0.18 * bulk, 0.4), 0.055, 0.07, "leather")
    for dx, dy in ((0, 0), (0.035, 0.02), (-0.03, 0.02)):
        body.tube((0.1 + dx, 0.18 * bulk + dy, 0.38), (0.14 + dx, 0.175 * bulk + dy, 0.52), 0.007, 0.007, "string", sides=4)


def add_round_shield(arm, side, radius=0.23, face="Team", rim="steel"):
    normal = Vector((side * 0.45, -0.9, 0)).normalized()
    centre = HAND + Vector((side * 0.03, -0.05, 0.02))
    arm.tube(centre - normal * 0.02, centre + normal * 0.02, radius, radius * 0.97, rim, sides=14)
    arm.tube(centre, centre + normal * 0.035, radius * 0.86, radius * 0.8, face, sides=14)
    arm.ball(0.06, centre + normal * 0.035, "gold", detail=1)


def add_staff(arm, orb="gem", reach=0.6, wood="wood_dark"):
    d = (0, -0.12, 1)
    arm.tube(along(d, -0.42), along(d, reach), 0.02, 0.024, wood, sides=6)
    for step in range(3):
        a = step * math.tau / 3
        arm.tube(along(d, reach - 0.04), along(d, reach + 0.12) + Vector((math.cos(a) * 0.06, math.sin(a) * 0.06, 0)), 0.016, 0.008, wood, sides=5)
    arm.ball(0.058, along(d, reach + 0.09), orb, detail=1, smooth=False)


def add_cape(body, width=0.42, bulk=1.0, mat="Team"):
    body.beam((0, 0.13 * bulk, 0.41), (0, 0.22 * bulk, 0.02), width, 0.03, mat, end_scale=1.15)
    body.beam((0, 0.22 * bulk, 0.03), (0, 0.33 * bulk, -0.32), width * 1.15, 0.03, mat, end_scale=1.12)


def add_robe(body, mat, trim="gold"):
    body.tube((0, 0, 0.1), (0, 0, -0.39), 0.175, 0.29, mat, sides=10)
    body.tube((0, 0, -0.36), (0, 0, -0.4), 0.287, 0.298, trim, sides=10)


def hood(head, mat):
    head.ball(0.178, (0, 0.035, 0.16), mat, scale=(1.0, 0.98, 1.02))
    head.tube((0, 0.1, 0.24), (0, 0.28, 0.16), 0.09, 0.01, mat, sides=7)


# ------------------------------------------------------------------ elfler

def elf(cloth="leafcloth", hair="blond", sleeve="linen", limb=0.88, bulk=0.92, tabard=True):
    p = humanoid("elfskin", cloth, sleeve, "greencloth", "leather", bulk, limb, tabard)
    head = p["head"]
    head.ball(0.16, (0, 0.03, 0.155), hair, scale=(0.98, 0.95, 1.02))
    head.ball(0.138, (0, -0.03, 0.125), "elfskin", scale=(0.94, 0.92, 1.05))
    head.box((0.03, 0.045, 0.045), (0, -0.16, 0.11), "elfskin", bevel=0.008)
    head.beam((0, 0.12, 0.2), (0, 0.17, -0.16), 0.2, 0.06, hair, end_scale=0.6, bevel=0.01)
    for side in (-1, 1):
        head.ball(0.021, (side * 0.052, -0.146, 0.15), "eye", detail=1)
        head.tube((side * 0.12, -0.01, 0.13), (side * 0.23, 0.07, 0.27), 0.035, 0.003, "elfskin", sides=5)
    return p


def elffighter(at):
    p = elf()
    p["body"].box((0.36, 0.25, 0.2), (0, 0, 0.32), "darksteel", taper=1.12, bevel=0.03)
    add_sword(p["armR"], 0.58, width=0.055)
    add_round_shield(p["armL"], 1, 0.2, "leafcloth", "gold")
    return finish("elffighter", p, at)


def elfarcher(at):
    p = elf(hair="hair")
    hood(p["head"], "leafcloth")
    p["head"].ball(0.135, (0, -0.045, 0.125), "elfskin", scale=(0.94, 0.9, 1.02))
    for side in (-1, 1):
        p["head"].ball(0.021, (side * 0.05, -0.155, 0.15), "eye", detail=1)
    add_quiver(p["body"])
    add_bow(p["armL"], 0.5)
    return finish("elfarcher", p, at)


def elfshaman(at):
    p = elf("leafcloth", "blond", "leafcloth", tabard=False)
    add_robe(p["body"], "leafcloth")
    p["body"].box((0.09, 0.03, 0.44), (0, -0.215, -0.12), "Team", rot=(-0.235, 0, 0), bevel=0.004)
    for step in range(8):
        a = step * math.tau / 8
        p["head"].ball(0.035, (0.155 * math.cos(a), 0.155 * math.sin(a), 0.225), "leaf_light" if step % 2 else "petalpink", detail=1, smooth=False)
    add_staff(p["armR"], "greenglow", 0.55, "wood")
    return finish("elfshaman", p, at)


def elfcaptain(at):
    p = elf("darksteel", "beard", "leafcloth", 0.95, 0.98)
    add_cape(p["body"], 0.4)
    head = p["head"]
    head.tube((0, 0, 0.2), (0, 0, 0.235), 0.158, 0.156, "gold", sides=12)
    for side in (-1, 1):
        head.tube((side * 0.1, -0.12, 0.22), (side * 0.16, -0.1, 0.38), 0.022, 0.002, "gold", sides=5)
    add_sword(p["armR"], 0.68, width=0.06)
    add_bow(p["armL"], 0.4, "wood_dark")
    return finish("elfcaptain", p, at)


def wose(at):
    p = shapes("body", "head", "armL", "armR", "legL", "legR", "elite")
    body = p["body"]
    body.tube((0, 0, -0.12), (0, 0, 0.55), 0.25, 0.2, "bark", sides=8)
    body.ball(0.26, (0, 0, 0.5), "bark", scale=(1.1, 0.95, 0.8), detail=2, smooth=False, dent=0.12)
    body.tube((0, -0.23, 0.02), (0, -0.21, 0.3), 0.09, 0.07, "Team", sides=6)
    head = p["head"]
    head.ball(0.2, (0, 0, 0.12), "bark", scale=(1, 0.95, 1.05), smooth=False, dent=0.1)
    head.tube((0, -0.17, 0.1), (0, -0.32, 0.06), 0.045, 0.02, "bark", sides=5)
    head.box((0.17, 0.06, 0.03), (0, -0.175, 0.0), "eye", bevel=0)
    for side in (-1, 1):
        head.ball(0.03, (side * 0.08, -0.175, 0.17), "greenglow", detail=1)
    for x, y, z, r, mat in ((0, 0.02, 0.42, 0.27, "leaf"), (0.22, 0, 0.32, 0.18, "leaf_light"), (-0.22, 0.03, 0.34, 0.19, "leaf"), (0.05, 0.2, 0.34, 0.19, "leaf_light"), (0, -0.08, 0.56, 0.17, "leaf_light")):
        head.ball(r, (x, y, z), mat, detail=1, smooth=False, dent=0.12)
    for side, key in SIDES:
        arm = p[key]
        arm.ball(0.12, (0, 0, 0), "bark", smooth=False, dent=0.1, detail=1)
        elbow = Vector((side * 0.13, -0.02, -0.24))
        hand = Vector((side * 0.06, -0.3, -0.3))
        arm.tube((0, 0, 0), elbow, 0.085, 0.07, "bark", sides=6)
        arm.tube(elbow, hand, 0.075, 0.09, "bark", sides=6)
        for dx in (-0.07, 0, 0.07):
            arm.tube(hand + Vector((dx, 0, 0)), hand + Vector((dx * 1.8, -0.16, -0.04)), 0.032, 0.006, "bark", sides=5)
        arm.ball(0.1, elbow + Vector((side * 0.06, 0.04, 0.05)), "leaf", detail=1, smooth=False, dent=0.15)
    for key in ("legL", "legR"):
        leg = p[key]
        leg.tube((0, 0, 0.05), (0, 0, -0.32), 0.12, 0.1, "bark", sides=6)
        for dx, dy in ((0.12, -0.1), (-0.1, -0.13), (0, 0.13)):
            leg.tube((0, 0, -0.28), (dx * 1.3, dy * 1.4, -0.41), 0.07, 0.012, "bark", sides=5)
    p["elite"].tube((0, 0, 0.4), (0, 0, 0.46), 0.27, 0.27, "gold", sides=10)
    p["bulk"] = 1.25
    return finish("wose", p, at, neck=0.66)


def merman(at):
    p = humanoid("merskin", "merskin", "merskin", "merscale", "merscale", 1.05, 1.08, tabard=False)
    body = p["body"]
    del p["legL"], p["legR"]
    body.box((0.4, 0.27, 0.08), (0, 0, 0.09), "gold", bevel=0.015)
    body.beam((-0.17, -0.15, 0.4), (0.15, -0.16, 0.12), 0.08, 0.025, "Team")
    body.tube((0, 0, 0.08), (0, 0.02, -0.2), 0.17, 0.14, "merscale", sides=9)
    tail = Shape()
    for start, end, r1, r2 in (((0, 0, 0), (0, 0.16, -0.14), 0.14, 0.11), ((0, 0.16, -0.14), (0, 0.38, -0.14), 0.11, 0.07), ((0, 0.38, -0.14), (0, 0.5, -0.02), 0.07, 0.04)):
        tail.tube(start, end, r1, r2, "merscale", sides=8)
    for side in (-1, 1):
        tail.sheet([(0, 0.48, -0.03), (side * 0.24, 0.62, 0.12), (side * 0.08, 0.6, 0.02)], "Team", 0.02)
    p["tail"], p["tail_at"] = tail, (0, 0.02, -0.2)
    head = p["head"]
    for step in range(5):
        a = -0.35 + step * 0.4
        head.tube((0, 0.12 * math.sin(a), 0.13 + 0.13 * math.cos(a)), (0, 0.25 * math.sin(a), 0.13 + 0.27 * math.cos(a)), 0.045, 0.004, "merscale", sides=5)
    add_spear(p["armR"], 0.6, 0.45, "gold", prongs=3)
    add_round_shield(p["armL"], 1, 0.19, "Team", "gold")
    return finish("merman", p, at, hip=0.36)


# ------------------------------------------------------------------ olumsuzler

def skeletal(tabard=True):
    p = shapes("body", "head", "armL", "armR", "legL", "legR", "elite")
    body = p["body"]
    body.box((0.26, 0.15, 0.1), (0, 0, 0.01), "bone", bevel=0.025)
    body.tube((0, 0.03, 0), (0, 0.02, 0.48), 0.035, 0.03, "bone_dark", sides=6)
    for i, width in enumerate((0.24, 0.3, 0.34, 0.33)):
        z = 0.17 + i * 0.07
        body.box((width, 0.2, 0.03), (0, -0.01, z), "bone", bevel=0.01)
    body.box((0.05, 0.03, 0.26), (0, -0.115, 0.28), "bone_dark", bevel=0.005)
    if tabard:
        body.box((0.17, 0.02, 0.3), (0, -0.09, -0.12), "Team", bevel=0.004)
        body.box((0.2, 0.02, 0.3), (0, 0.1, -0.12), "Team", bevel=0.004)
    head = p["head"]
    head.ball(0.145, (0, 0.01, 0.16), "bone", scale=(0.92, 1.0, 0.95))
    head.box((0.15, 0.12, 0.08), (0, -0.06, 0.045), "bone", bevel=0.015)
    head.box((0.12, 0.02, 0.02), (0, -0.125, 0.055), "eye", bevel=0)
    for side in (-1, 1):
        head.ball(0.042, (side * 0.056, -0.112, 0.155), "eye", detail=1)
        head.ball(0.018, (side * 0.056, -0.15, 0.155), "blueeye", detail=1)
    for side, key in SIDES:
        arm, elbow = p[key], (side * 0.045, 0.02, -0.17)
        arm.ball(0.055, (0, 0, 0), "bone", detail=1)
        arm.tube((0, 0, 0), elbow, 0.03, 0.026, "bone", sides=6)
        arm.ball(0.036, elbow, "bone_dark", detail=1)
        arm.tube(elbow, HAND, 0.028, 0.022, "bone", sides=6)
        arm.ball(0.042, HAND, "bone", detail=1)
    for key in ("legL", "legR"):
        leg = p[key]
        leg.tube((0, 0, 0), (0, 0, -0.2), 0.036, 0.03, "bone", sides=6)
        leg.ball(0.042, (0, 0, -0.2), "bone_dark", detail=1)
        leg.tube((0, 0, -0.2), (0, 0, -0.38), 0.03, 0.026, "bone", sides=6)
        leg.box((0.08, 0.18, 0.045), (0, -0.035, -0.397), "bone", bevel=0.01)
    elite_shoulders(p["elite"], 0.9, "darksteel")
    p["bulk"] = 0.88
    return p


def skeleton(at):
    p = skeletal()
    p["head"].ball(0.155, (0, 0.015, 0.19), "rust", scale=(0.98, 1.02, 0.78))
    add_axe(p["armR"], 0.46, blade="rust")
    add_round_shield(p["armL"], 1, 0.21, "rust", "darksteel")
    return finish("skeleton", p, at)


def skelarcher(at):
    p = skeletal()
    add_quiver(p["body"], 0.75)
    add_bow(p["armL"], 0.44, "bone_dark")
    return finish("skelarcher", p, at)


def ghoul(at):
    p = humanoid("ghoulskin", "ghoulskin", "ghoulskin", "ragcloth", "ghoulskin", 1.05, 1.1, tabard=False, eyes="greenglow", elite="bone")
    p["body"].box((0.3, 0.03, 0.3), (0, -0.13, -0.05), "Team", bevel=0.01)
    for step in range(4):
        p["body"].tube((0, 0.12, 0.44 - step * 0.1), (0, 0.23, 0.5 - step * 0.1), 0.04, 0.004, "bone", sides=5)
    p["head"].box((0.15, 0.08, 0.05), (0, -0.115, 0.04), "eye", bevel=0.005)
    for dx in (-0.05, 0, 0.05):
        p["head"].tube((dx, -0.15, 0.07), (dx, -0.16, 0.025), 0.013, 0.001, "bone", sides=4)
    for _, key in SIDES:
        for dx in (-0.05, 0, 0.05):
            p[key].tube(HAND + Vector((dx, -0.03, 0)), HAND + Vector((dx * 1.3, -0.24, -0.02)), 0.02, 0.002, "bone", sides=4)
    return finish("ghoul", p, at, hip=0.38, leg_scale=0.9)


def corpse(at):
    p = humanoid("deadskin", "ragcloth", "ragcloth", "ragcloth", "leather_dark", 1.0, 1.0, tabard=False, eyes="redeye", elite="bone")
    p["body"].box((0.2, 0.03, 0.26), (0.05, -0.135, 0.2), "Team", rot=(0.05, 0, 0.15), bevel=0.01)
    p["body"].box((0.13, 0.03, 0.12), (-0.09, -0.137, 0.27), "bone_dark", bevel=0.01)
    p["head"].ball(0.15, (0.02, 0.04, 0.165), "hair_black", scale=(0.95, 0.9, 0.95), dent=0.12, smooth=False)
    p["head"].box((0.1, 0.05, 0.045), (0, -0.13, 0.05), "eye", bevel=0.005)
    return finish("corpse", p, at)


def ghost(at):
    p = shapes("body", "head", "armL", "armR", "elite")
    body = p["body"]
    body.tube((0, 0, 0.42), (0, 0, 0.0), 0.16, 0.24, "ghostglow", sides=9)
    body.tube((0, 0, 0.02), (0, 0.06, -0.24), 0.24, 0.13, "ghostdark", sides=9)
    for step in range(5):
        a = step * math.tau / 5
        body.tube((0.12 * math.cos(a), 0.05 + 0.12 * math.sin(a), -0.16), (0.2 * math.cos(a), 0.14 + 0.18 * math.sin(a), -0.4), 0.07, 0.003, "ghostdark", sides=5)
    body.box((0.13, 0.03, 0.34), (0, -0.19, 0.2), "Team", rot=(-0.18, 0, 0), bevel=0.006)
    head = p["head"]
    hood(head, "ghostglow")
    head.ball(0.13, (0, -0.05, 0.13), "eye", scale=(0.95, 0.85, 1.05))
    for side in (-1, 1):
        head.ball(0.028, (side * 0.05, -0.155, 0.155), "blueeye", detail=1)
    for side, key in SIDES:
        arm = p[key]
        arm.tube((0, 0, 0.02), HAND + Vector((side * 0.05, 0.02, 0.04)), 0.075, 0.12, "ghostglow", sides=8)
        for dx in (-0.04, 0, 0.04):
            arm.tube(HAND + Vector((side * 0.05 + dx, 0, 0.03)), HAND + Vector((side * 0.05 + dx, -0.16, 0.0)), 0.02, 0.003, "ghostdark", sides=4)
    p["elite"].tube((0, 0, 0.74), (0, 0, 0.79), 0.17, 0.19, "gold", sides=8)
    p["bulk"] = 0.85
    return finish("ghost", p, at, hip=0.5)


def wing(shape, side, span, mat, bone, height=0.4, feathered=False):
    root, wrist = Vector((0, 0, 0)), Vector((side * span * 0.42, 0.05, height))
    tips = [Vector((side * span, 0.12, height * 0.72)), Vector((side * span * 0.86, 0.16, -0.05)), Vector((side * span * 0.52, 0.14, -0.2)), Vector((side * span * 0.16, 0.08, -0.22))]
    order = [root, wrist, *tips]
    for a, b in zip(range(1, len(order) - 1), range(2, len(order))):
        shape.sheet([root, order[a], order[b]] if side > 0 else [root, order[b], order[a]], mat, 0.018)
    shape.tube(root, wrist, 0.035, 0.028, bone, sides=5)
    for tip in tips[:3]:
        shape.tube(wrist, tip, 0.02, 0.005, bone, sides=4)
    if feathered:
        for i in range(5):
            start = wrist.lerp(tips[0], i / 5)
            shape.beam(start, start + Vector((side * 0.07, 0.05, -0.36 + i * 0.03)), 0.1, 0.02, "feather_light" if i % 2 else mat, end_scale=0.5)


def bat(at):
    p = shapes("body", "head", "wingL", "wingR", "elite")
    p["body"].ball(0.16, (0, 0, 0.15), "batfur", scale=(0.95, 0.95, 1.25), smooth=False, dent=0.08)
    p["body"].box((0.16, 0.03, 0.13), (0, -0.15, 0.15), "Team", bevel=0.02)
    for side in (-1, 1):
        p["body"].tube((side * 0.06, 0, -0.02), (side * 0.07, -0.04, -0.13), 0.02, 0.008, "bone", sides=4)
    head = p["head"]
    head.ball(0.135, (0, -0.02, 0.05), "batfur", smooth=False, dent=0.05)
    head.box((0.07, 0.06, 0.05), (0, -0.14, 0.03), "batwing", bevel=0.01)
    for side in (-1, 1):
        head.tube((side * 0.07, 0, 0.12), (side * 0.13, 0.02, 0.32), 0.06, 0.004, "batwing", sides=4)
        head.ball(0.026, (side * 0.055, -0.125, 0.085), "redeye", detail=1)
        head.tube((side * 0.025, -0.16, 0.01), (side * 0.025, -0.165, -0.05), 0.011, 0.001, "bone", sides=4)
    wing(p["wingL"], 1, 0.72, "batwing", "batfur", 0.26)
    wing(p["wingR"], -1, 0.72, "batwing", "batfur", 0.26)
    p["wingL_at"], p["wingR_at"] = (0.1, 0.03, 0.22), (-0.1, 0.03, 0.22)
    p["elite"].tube((0, 0, 0.27), (0, 0, 0.31), 0.12, 0.12, "gold", sides=8)
    p["bulk"] = 1
    return finish("bat", p, at, hip=0.62, neck=0.36)


def sorcerer(name, at, leader):
    p = humanoid("deadskin" if leader else "skin", "purplecloth" if leader else "darkcloth", None, "darkcloth", "darkcloth", 0.98, 0.95, tabard=False, eyes="greenglow", elite="bone")
    cloth = "purplecloth" if leader else "darkcloth"
    add_robe(p["body"], cloth, "gold" if leader else "bone_dark")
    p["body"].box((0.1, 0.03, 0.44), (0, -0.215, -0.12), "Team", rot=(-0.235, 0, 0), bevel=0.004)
    head = p["head"]
    hood(head, cloth)
    head.ball(0.13, (0, -0.045, 0.125), "deadskin" if leader else "skin", scale=(0.94, 0.9, 1.02))
    for side in (-1, 1):
        head.ball(0.022, (side * 0.05, -0.152, 0.148), "greenglow", detail=1)
    if leader:
        add_cape(p["body"], 0.44, 1.1)
        head.tube((0, -0.08, 0.07), (0, -0.15, -0.13), 0.08, 0.01, "beard", sides=6)
        for step in range(7):
            a = step * math.tau / 7
            head.tube((0.17 * math.cos(a), 0.03 + 0.17 * math.sin(a), 0.22), (0.21 * math.cos(a), 0.03 + 0.21 * math.sin(a), 0.36), 0.028, 0.003, "bone", sides=4)
        add_staff(p["armR"], "greenglow", 0.62)
        p["armR"].ball(0.075, along((0, -0.12, 1), 0.68), "bone", detail=1)
    else:
        add_staff(p["armR"], "greenglow", 0.5)
    p["armL"].ball(0.055, HAND + Vector((0, -0.06, 0.09)), "greenglow", detail=1, smooth=False)
    return finish(name, p, at)


# ------------------------------------------------------------------ cuceler

def dwarf(cloth="steel", beard="redbeard", sleeve="darksteel", helmet=True, tabard=True):
    p = humanoid("skin", cloth, sleeve, "leather_dark", "leather", 1.22, 1.25, tabard)
    head = p["head"]
    head.ball(0.12, (0, -0.07, 0.03), beard, scale=(1.25, 0.8, 1.0), smooth=False, dent=0.05)
    head.tube((0, -0.1, 0.04), (0, -0.21, -0.3), 0.13, 0.025, beard, sides=7)
    head.box((0.2, 0.05, 0.035), (0, -0.15, 0.075), beard, bevel=0.01)
    head.box((0.055, 0.07, 0.06), (0, -0.165, 0.11), "skin", bevel=0.015)
    if helmet:
        head.ball(0.172, (0, 0.01, 0.175), "steel", scale=(1.0, 1.02, 0.86))
        head.tube((0, 0, 0.15), (0, 0, 0.19), 0.186, 0.18, "gold", sides=12)
    return p


def dwarffighter(at):
    p = dwarf()
    add_axe(p["armR"], 0.46, double=True)
    add_round_shield(p["armL"], 1, 0.23)
    return finish("dwarffighter", p, at, hip=0.31, leg_scale=0.74)


def dwarflord(at):
    p = dwarf(beard="beard")
    add_cape(p["body"], 0.5, 1.15)
    for side in (-1, 1):
        p["head"].tube((side * 0.13, 0, 0.23), (side * 0.27, -0.02, 0.3), 0.045, 0.032, "bone", sides=7)
        p["head"].tube((side * 0.27, -0.02, 0.3), (side * 0.29, -0.08, 0.44), 0.032, 0.002, "bone", sides=7)
    add_axe(p["armR"], 0.6, double=True, blade="gold")
    add_round_shield(p["armL"], 1, 0.25, rim="gold")
    return finish("dwarflord", p, at, hip=0.31, leg_scale=0.74)


def thunderer(at):
    p = dwarf("leather", "hair", "linen", helmet=False)
    head = p["head"]
    head.tube((0, 0, 0.2), (0, 0, 0.225), 0.26, 0.25, "leather_dark", sides=12)
    head.tube((0, 0, 0.22), (0, 0, 0.33), 0.155, 0.13, "leather_dark", sides=10)
    head.beam((0.12, 0.06, 0.24), (0.2, 0.18, 0.46), 0.03, 0.06, "Team", end_scale=0.4)
    d = (0.25, -1, 0.35)
    arm = p["armR"]
    arm.beam(along(d, -0.22), along(d, 0.1), 0.05, 0.085, "wood", end_scale=0.75)
    arm.tube(along(d, 0.05), along(d, 0.6), 0.03, 0.03, "darksteel", sides=8)
    arm.tube(along(d, 0.56), along(d, 0.64), 0.036, 0.045, "gold", sides=8)
    return finish("thunderer", p, at, hip=0.31, leg_scale=0.74)


def guardsman(at):
    p = dwarf("steel", "hair_black", "steel")
    add_spear(p["armR"], 0.62, 0.4)
    shield = p["armL"]
    centre = HAND + Vector((0.05, -0.08, 0.02))
    shield.box((0.46, 0.05, 0.66), centre, "steel", rot=(0, 0, 0.35), bevel=0.03)
    shield.box((0.36, 0.05, 0.54), centre + Vector((0.007, -0.02, 0)), "Team", rot=(0, 0, 0.35), bevel=0.02)
    shield.ball(0.075, centre + Vector((0.02, -0.05, 0)), "gold", detail=1)
    return finish("guardsman", p, at, hip=0.31, leg_scale=0.74)


def ulfserker(at):
    p = dwarf("skin", "redbeard", "skin", helmet=False)
    head = p["head"]
    for step in range(6):
        a = -0.5 + step * 0.42
        head.tube((0, 0.12 * math.sin(a), 0.13 + 0.12 * math.cos(a)), (0, 0.3 * math.sin(a), 0.13 + 0.33 * math.cos(a)), 0.05, 0.004, "redbeard", sides=5)
    p["body"].beam((-0.2, -0.165, 0.4), (0.18, -0.175, 0.12), 0.07, 0.02, "leather_dark")
    for _, key in SIDES:
        add_axe(p[key], 0.34)
    return finish("ulfserker", p, at, hip=0.31, leg_scale=0.74)


def thief(at):
    p = humanoid("skin", "darkcloth", "leather", "darkcloth", "leather_dark", 0.93, 0.9)
    hood(p["head"], "darkcloth")
    p["head"].ball(0.13, (0, -0.045, 0.125), "skin", scale=(0.95, 0.9, 1.0))
    p["head"].box((0.23, 0.09, 0.085), (0, -0.12, 0.05), "Team", bevel=0.02)
    for side in (-1, 1):
        p["head"].ball(0.021, (side * 0.05, -0.152, 0.148), "eye", detail=1)
    add_cape(p["body"], 0.34, 0.95, "darkcloth")
    d = (0, -0.8, 0.75)
    for _, key in SIDES:
        p[key].beam(along(d, 0.03), along(d, 0.32), 0.018, 0.05, "steel", end_scale=0.1)
    return finish("thief", p, at)


def beast(kind, fur, dark, cloth="Team"):
    s = shapes("mount", "mhead", "mlegFL", "mlegFR", "mlegBL", "mlegBR", "tail")
    body = s["mount"]
    body.ball(0.21, (0, -0.2, 0), fur, scale=(0.95, 1.1, 1.05))
    body.ball(0.21, (0, 0.22, 0.01), fur, scale=(0.96, 1.1, 1.02))
    body.tube((0, -0.25, 0), (0, 0.27, 0), 0.19, 0.19, fur, sides=12, smooth=True)
    body.box((0.42, 0.4, 0.24), (0, 0.02, 0.06), cloth, bevel=0.05)
    body.box((0.24, 0.3, 0.09), (0, 0.02, 0.21), "leather", bevel=0.03)
    head = s["mhead"]
    if kind == "horse":
        head.beam((0, 0.05, -0.05), (0, -0.2, 0.3), 0.17, 0.24, fur, end_scale=0.72, bevel=0.035)
        head.beam((0, -0.13, 0.34), (0, -0.44, 0.17), 0.14, 0.17, fur, end_scale=0.68, bevel=0.03)
        head.beam((0, 0.13, 0.05), (0, -0.1, 0.42), 0.05, 0.09, dark)
        for side in (-1, 1):
            head.tube((side * 0.045, -0.13, 0.4), (side * 0.055, -0.12, 0.5), 0.028, 0.004, fur, sides=5)
            head.ball(0.02, (side * 0.068, -0.23, 0.32), "eye", detail=1)
        s["tail"].beam((0, 0, 0), (0, 0.13, -0.12), 0.07, 0.07, dark, end_scale=1.2)
        s["tail"].beam((0, 0.13, -0.11), (0, 0.17, -0.4), 0.084, 0.084, dark, end_scale=0.3)
    else:
        head.tube((0, 0.05, -0.02), (0, -0.14, 0.24), 0.15, 0.11, "feather_light", sides=8)
        head.ball(0.14, (0, -0.17, 0.3), "feather_light", scale=(0.95, 1.1, 1.0), smooth=False, dent=0.05)
        head.beam((0, -0.27, 0.3), (0, -0.42, 0.26), 0.09, 0.1, "gold", end_scale=0.5)
        head.beam((0, -0.4, 0.27), (0, -0.45, 0.17), 0.05, 0.05, "gold", end_scale=0.2)
        for side in (-1, 1):
            head.tube((side * 0.06, -0.12, 0.4), (side * 0.09, -0.06, 0.52), 0.035, 0.003, fur, sides=4)
            head.ball(0.024, (side * 0.09, -0.24, 0.34), "eye", detail=1)
        s["tail"].tube((0, 0, 0), (0, 0.3, -0.06), 0.04, 0.03, fur, sides=6)
        s["tail"].ball(0.075, (0, 0.34, -0.06), dark, detail=1, smooth=False)
    for key in ("mlegFL", "mlegFR", "mlegBL", "mlegBR"):
        leg = s[key]
        talon = kind == "gryphon" and key.startswith("mlegF")
        leg.beam((0, 0, 0.04), (0, 0.01, -0.23), 0.128, 0.152, fur, end_scale=0.7, bevel=0.015)
        leg.beam((0, 0.01, -0.22), (0, 0, -0.41), 0.08, 0.09, "gold" if talon else fur, end_scale=0.85, bevel=0.01)
        leg.box((0.11, 0.13, 0.07), (0, -0.015, -0.42), "gold" if talon else dark, bevel=0.01)
    return s


def finish_mounted(name, rider, s, at, hip=0.27, height=0.55, body_scale=1.0):
    root = add_root(name, at)
    mount = add_shape(f"{name}_mount", s["mount"], (0, 0, height), root)
    add_shape(f"{name}_mhead", s["mhead"], (0, -0.33, 0.1), mount)
    add_shape(f"{name}_tail", s["tail"], (0, 0.43, 0.08), mount)
    for key, x, y in (("mlegFL", 0.115, -0.27), ("mlegFR", -0.115, -0.27), ("mlegBL", 0.12, 0.29), ("mlegBR", -0.12, 0.29)):
        add_shape(f"{name}_{key}", s[key], (x, y, -0.09), mount)
    for side, key in ((1, "wingL"), (-1, "wingR")):
        if key in s:
            add_shape(f"{name}_{key}", s[key], (side * 0.16, -0.12, 0.14), mount)
    finish(name, rider, at, hip=hip, parent=mount)
    for side, key in ((1, "legL"), (-1, "legR")):
        leg = bpy.data.objects[f"{name}_{key}"]
        leg.location.x = side * 0.15
        leg.rotation_euler = (-0.75, side * -0.42, 0)
        leg.scale = (0.9, 0.9, 0.8)
    bpy.data.objects[f"{name}_body"].scale = (body_scale,) * 3
    return root


def elfscout(at):
    rider = elf(hair="blond")
    add_sword(rider["armR"], 0.55, width=0.05)
    add_bow(rider["armL"], 0.32)
    return finish_mounted("elfscout", rider, beast("horse", "horse_white", "mane_grey"), at)


def horseman(at):
    rider = humanoid("skin", "steel", "steel", "darksteel", "steel", 1.05, 1.12)
    head = rider["head"]
    head.tube((0, 0, -0.02), (0, 0, 0.27), 0.165, 0.18, "steel", sides=10)
    head.tube((0, 0, 0.27), (0, 0, 0.33), 0.18, 0.09, "steel", sides=10)
    head.box((0.24, 0.06, 0.03), (0, -0.16, 0.165), "eye", bevel=0)
    head.beam((0, 0.05, 0.3), (0, 0.22, 0.42), 0.05, 0.1, "Team", end_scale=0.4)
    d = (0, -1, 0.32)
    rider["armR"].tube(along(d, -0.4), along(d, 0.95), 0.04, 0.014, "wood", sides=7)
    rider["armR"].tube(along(d, 0.92), along(d, 1.05), 0.022, 0.002, "steel", sides=6)
    rider["armR"].tube(along(d, 0.05), along(d, 0.13), 0.09, 0.04, "gold", sides=8)
    add_round_shield(rider["armL"], 1, 0.2)
    return finish_mounted("horseman", rider, beast("horse", "horse_dark", "hair_black"), at)


def gryphon(at):
    s = beast("gryphon", "feather", "leather_dark")
    s["wingL"], s["wingR"] = Shape(), Shape()
    wing(s["wingL"], 1, 0.85, "feather", "feather", 0.42, feathered=True)
    wing(s["wingR"], -1, 0.85, "feather", "feather", 0.42, feathered=True)
    rider = dwarf()
    add_axe(rider["armR"], 0.42)
    return finish_mounted("gryphon", rider, s, at, body_scale=0.78)


# ------------------------------------------------------------------ ejderler

def drake(name, at, skin, weapon, wings=0.95, bulk=1.25, armor=False, leader=False):
    p = shapes("body", "head", "armL", "armR", "legL", "legR", "tail", "elite")
    body = p["body"]
    body.ball(0.25, (0, 0.01, 0.12), skin, scale=(0.95, 0.92, 1.0), smooth=False)
    body.ball(0.27, (0, -0.01, 0.36), skin, scale=(1.08, 0.88, 0.92), smooth=False)
    body.ball(0.21, (0, -0.1, 0.22), "drakebelly", scale=(0.95, 0.8, 1.35), smooth=False)
    body.tube((0, -0.02, 0.5), (0, -0.12, 0.7), 0.13, 0.1, skin, sides=8)
    body.box((0.26, 0.03, 0.3), (0, -0.24, 0.0), "Team", rot=(-0.12, 0, 0), bevel=0.01)
    body.tube((0, 0, 0.07), (0, 0, 0.12), 0.255, 0.255, "gold" if leader else "leather", sides=12)
    for step in range(4):
        body.tube((0, 0.2, 0.52 - step * 0.13), (0, 0.33, 0.6 - step * 0.13), 0.045, 0.004, "bone", sides=4)
    if armor:
        body.box((0.5, 0.42, 0.26), (0, -0.01, 0.38), "darksteel", taper=1.12, bevel=0.05)
    head = p["head"]
    head.ball(0.14, (0, -0.02, 0.05), skin, scale=(0.98, 1.1, 0.95), smooth=False)
    head.beam((0, -0.1, 0.05), (0, -0.36, 0.0), 0.18, 0.13, skin, end_scale=0.62, bevel=0.02)
    head.beam((0, -0.08, -0.03), (0, -0.3, -0.07), 0.14, 0.05, "drakebelly", end_scale=0.7)
    for side in (-1, 1):
        head.tube((side * 0.07, 0.06, 0.13), (side * 0.13, 0.3, 0.27), 0.04, 0.003, "bone", sides=5)
        head.ball(0.026, (side * 0.085, -0.13, 0.11), "redeye", detail=1)
        head.tube((side * 0.045, -0.31, -0.01), (side * 0.045, -0.32, -0.07), 0.012, 0.001, "bone", sides=4)
    for side, key in SIDES:
        arm, elbow = p[key], (side * 0.06, 0.02, -0.18)
        arm.ball(0.115, (0, 0, 0), "darksteel" if armor else skin, smooth=False)
        arm.tube((0, 0, 0), elbow, 0.09, 0.075, skin)
        arm.tube(elbow, HAND, 0.075, 0.062, skin)
        for dx in (-0.04, 0, 0.04):
            arm.tube(HAND + Vector((dx, -0.02, 0)), HAND + Vector((dx * 1.2, -0.13, -0.03)), 0.022, 0.002, "bone", sides=4)
    for key in ("legL", "legR"):
        leg = p[key]
        leg.beam((0, 0.02, 0.06), (0, -0.06, -0.2), 0.17, 0.22, skin, end_scale=0.7, bevel=0.025)
        leg.beam((0, -0.05, -0.18), (0, 0.05, -0.36), 0.11, 0.12, skin, end_scale=0.85, bevel=0.015)
        leg.box((0.15, 0.25, 0.08), (0, -0.05, -0.41), skin, bevel=0.02)
        for dx in (-0.05, 0, 0.05):
            leg.tube((dx, -0.16, -0.41), (dx, -0.25, -0.435), 0.022, 0.002, "bone", sides=4)
    tail = p["tail"]
    tail.tube((0, 0, 0), (0, 0.3, -0.16), 0.13, 0.085, skin)
    tail.tube((0, 0.29, -0.155), (0, 0.58, -0.2), 0.085, 0.045, skin)
    tail.tube((0, 0.57, -0.2), (0, 0.8, -0.1), 0.045, 0.004, skin)
    p["tail_at"] = (0, 0.14, 0.02)
    if wings:
        p["wingL"], p["wingR"] = Shape(), Shape()
        wing(p["wingL"], 1, wings, "membrane", skin, 0.5)
        wing(p["wingR"], -1, wings, "membrane", skin, 0.5)
    if weapon == "sword":
        add_sword(p["armR"], 0.68, width=0.1)
    elif weapon == "spear":
        add_spear(p["armR"], 0.75, 0.5)
        add_round_shield(p["armL"], 1, 0.24, rim="darksteel")
    p["elite"].tube((0, -0.05, 0.52), (0, -0.07, 0.58), 0.155, 0.15, "gold", sides=9)
    elite_shoulders(p["elite"], bulk, "gold")
    p["bulk"] = bulk
    return finish(name, p, at, hip=0.46, neck=0.74)


def saurian(name, at, caster):
    p = humanoid("saurian", "saurian", "saurian", "saurian", "saurian", 0.86, 0.85, tabard=False)
    p["body"].ball(0.15, (0, -0.06, 0.2), "saurian_light", scale=(0.9, 0.75, 1.25), smooth=False)
    p["body"].box((0.26, 0.03, 0.26), (0, -0.13, -0.05), "Team", bevel=0.01)
    head = p["head"] = Shape()
    head.ball(0.13, (0, 0, 0.1), "saurian", scale=(0.95, 1.1, 0.95), smooth=False)
    head.beam((0, -0.08, 0.1), (0, -0.33, 0.05), 0.15, 0.1, "saurian", end_scale=0.55, bevel=0.015)
    head.beam((0, -0.06, 0.03), (0, -0.28, 0.0), 0.11, 0.04, "saurian_light", end_scale=0.6)
    for side in (-1, 1):
        head.ball(0.032, (side * 0.085, -0.08, 0.16), "gold", detail=1)
    for step in range(4):
        a = -0.2 + step * 0.45
        head.tube((0, 0.1 * math.sin(a), 0.11 + 0.1 * math.cos(a)), (0, 0.24 * math.sin(a), 0.11 + 0.26 * math.cos(a)), 0.045, 0.003, "Team", sides=4)
    tail = Shape()
    tail.tube((0, 0, 0), (0, 0.26, -0.2), 0.08, 0.05, "saurian")
    tail.tube((0, 0.25, -0.195), (0, 0.56, -0.24), 0.05, 0.004, "saurian")
    p["tail"], p["tail_at"] = tail, (0, 0.08, 0.02)
    if caster:
        add_staff(p["armR"], "gem", 0.5)
        p["body"].tube((0, 0, 0.36), (0, 0, 0.42), 0.17, 0.12, "bone", sides=9)
    else:
        add_spear(p["armR"], 0.6, 0.45)
        add_round_shield(p["armL"], 1, 0.16, "saurian_light", "leather")
    return finish(name, p, at, hip=0.38, leg_scale=0.9)


# ------------------------------------------------------------------ arazi ekleri

def scenery():
    chest = Shape()
    chest.box((0.4, 0.27, 0.2), (0, 0, 0.1), "wood", bevel=0.01)
    chest.tube((-0.2, 0, 0.2), (0.2, 0, 0.2), 0.135, 0.135, "wood_dark", sides=10)
    for x in (-0.15, 0.15):
        chest.tube((x - 0.02, 0, 0.2), (x + 0.02, 0, 0.2), 0.145, 0.145, "gold", sides=10)
        chest.box((0.04, 0.285, 0.205), (x, 0, 0.1), "gold", bevel=0)
    chest.box((0.09, 0.03, 0.1), (0, -0.145, 0.2), "gem", bevel=0.01)

    dead = Shape()
    dead.tube((0, 0, -0.08), (0.03, 0, 0.5), 0.07, 0.045, "bark", sides=6)
    for start, end in (((0.02, 0, 0.35), (0.28, 0.05, 0.68)), ((0.03, 0, 0.48), (-0.18, 0.06, 0.85)), ((0.03, 0, 0.48), (0.1, -0.12, 0.92)), ((0.2, 0.04, 0.58), (0.36, -0.05, 0.62))):
        dead.tube(start, end, 0.035, 0.006, "bark", sides=5)

    cactus = Shape()
    cactus.tube((0, 0, -0.05), (0, 0, 0.6), 0.085, 0.075, "cactus", sides=8)
    cactus.ball(0.075, (0, 0, 0.6), "cactus", detail=1)
    for side, z in ((1, 0.28), (-1, 0.36)):
        cactus.tube((0, 0, z), (side * 0.2, 0, z + 0.03), 0.05, 0.05, "cactus", sides=7)
        cactus.tube((side * 0.2, 0, z), (side * 0.2, 0, z + 0.2), 0.052, 0.042, "cactus", sides=7)

    palm = Shape()
    palm.tube((0, 0, -0.08), (0.08, 0, 0.4), 0.06, 0.048, "wood", sides=7)
    palm.tube((0.08, 0, 0.39), (0.2, 0, 0.88), 0.048, 0.035, "wood", sides=7)
    for step in range(8):
        a = step * math.tau / 8
        mid = Vector((0.2 + 0.24 * math.cos(a), 0.24 * math.sin(a), 0.98))
        tip = Vector((0.2 + 0.46 * math.cos(a), 0.46 * math.sin(a), 0.74))
        palm.beam((0.2, 0, 0.88), mid, 0.06, 0.02, "palm", end_scale=2.0)
        palm.beam(mid, tip, 0.12, 0.02, "palm", end_scale=0.15)

    snowpine = Shape()
    snowpine.tube((0, 0, -0.08), (0, 0, 0.35), 0.055, 0.04, "bark", sides=6)
    for layer in range(4):
        base, radius = 0.2 + layer * 0.22, 0.36 - layer * 0.07
        snowpine.tube((0, 0, base), (0, 0, base + 0.4), radius, 0.004, "pine", sides=8)
        snowpine.tube((0, 0, base + 0.14), (0, 0, base + 0.42), radius * 0.68, 0.004, "snow", sides=8)
    return {"chest": chest, "deadtree": dead, "cactus": cactus, "palm": palm, "snowpine": snowpine}


PALETTE["petalpink"] = ("#f2a7c6", 0.8, 0.0, 0)


def drop(name):
    """Bir birimi parcalariyla siler; betik yeniden calistirilabilsin diye."""
    for obj in [o for o in bpy.data.objects if o.name == name or o.name.startswith(f"{name}_")]:
        bpy.data.objects.remove(obj, do_unlink=True)


ROWS = [
    [("elfcaptain", elfcaptain), ("elffighter", elffighter), ("elfarcher", elfarcher), ("elfshaman", elfshaman),
     ("elfscout", elfscout), ("wose", wose), ("merman", merman), ("horseman", horseman)],
    [("necromancer", lambda at: sorcerer("necromancer", at, True)), ("skeleton", skeleton), ("skelarcher", skelarcher),
     ("ghoul", ghoul), ("ghost", ghost), ("bat", bat), ("corpse", corpse), ("adept", lambda at: sorcerer("adept", at, False))],
    [("dwarflord", dwarflord), ("dwarffighter", dwarffighter), ("thunderer", thunderer), ("guardsman", guardsman),
     ("ulfserker", ulfserker), ("gryphon", gryphon), ("thief", thief)],
    [("drakeflare", lambda at: drake("drakeflare", at, "drake_gold", "sword", 1.05, 1.3, armor=True, leader=True)),
     ("drakeburner", lambda at: drake("drakeburner", at, "drake", "claw")),
     ("drakefighter", lambda at: drake("drakefighter", at, "drake_green", "sword", 0.85)),
     ("drakeclasher", lambda at: drake("drakeclasher", at, "drake", "spear", 0, 1.32, armor=True)),
     ("drakeglider", lambda at: drake("drakeglider", at, "drake_blue", "claw", 1.25, 1.05)),
     ("saurian", lambda at: saurian("saurian", at, False)), ("augur", lambda at: saurian("augur", at, True))],
]


def build_all():
    for row_index, row in enumerate(ROWS):
        for index, (name, builder) in enumerate(row):
            drop(name)
            builder(((index - (len(row) - 1) / 2) * 1.55, 5.4 + row_index * 2.6, 0))
    for index, (name, shape) in enumerate(scenery().items()):
        drop(name)
        add_shape(name, shape, ((index - 2) * 1.9, -9.0, 0), collection="Arazi")
