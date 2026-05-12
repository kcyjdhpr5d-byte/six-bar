from pptx import Presentation
from pptx.util import Inches, Pt, Emu
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.enum.shapes import MSO_SHAPE
import os

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)

# ── Vintage Color Palette ──
BG_CREAM = RGBColor(0xF5, 0xF0, 0xE5)       # 米白底色
BG_WARM = RGBColor(0xEB, 0xE4, 0xD5)         # 暖灰
DARK_BROWN = RGBColor(0x3E, 0x27, 0x23)       # 深棕主字
BURGUNDY = RGBColor(0x8B, 0x3A, 0x2A)         # 酒红强调
GOLD = RGBColor(0xA0, 0x7E, 0x5A)             # 哑金
LIGHT_GOLD = RGBColor(0xC9, 0xB8, 0x9E)       # 浅金装饰
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
NEAR_WHITE = RGBColor(0xFC, 0xF9, 0xF2)

# ── Helper functions ──

def set_slide_bg(slide, color):
    bg = slide.background
    fill = bg.fill
    fill.solid()
    fill.fore_color.rgb = color

def add_rect(slide, left, top, width, height, color, alpha=None):
    shape = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, left, top, width, height)
    shape.fill.solid()
    shape.fill.fore_color.rgb = color
    shape.line.fill.background()
    if alpha is not None:
        # python-pptx doesn't directly support alpha, skip
        pass
    return shape

def add_textbox(slide, left, top, width, height, text, font_size=18,
                color=DARK_BROWN, bold=False, alignment=PP_ALIGN.LEFT,
                font_name='Microsoft YaHei', line_spacing=1.5):
    txBox = slide.shapes.add_textbox(left, top, width, height)
    tf = txBox.text_frame
    tf.word_wrap = True
    p = tf.paragraphs[0]
    p.text = text
    p.font.size = Pt(font_size)
    p.font.color.rgb = color
    p.font.bold = bold
    p.font.name = font_name
    p.alignment = alignment
    p.space_after = Pt(line_spacing * 2)
    return txBox

def add_bullet_textbox(slide, left, top, width, height, items, font_size=16,
                       color=DARK_BROWN, font_name='Microsoft YaHei', bullet_color=None):
    txBox = slide.shapes.add_textbox(left, top, width, height)
    tf = txBox.text_frame
    tf.word_wrap = True
    for i, item in enumerate(items):
        if i == 0:
            p = tf.paragraphs[0]
        else:
            p = tf.add_paragraph()
        p.text = item
        p.font.size = Pt(font_size)
        p.font.color.rgb = color
        p.font.name = font_name
        p.space_after = Pt(10)
        p.level = 0
    return txBox

def add_decorative_line(slide, left, top, width, color=GOLD, height=Pt(2)):
    shape = slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, left, top, width, height)
    shape.fill.solid()
    shape.fill.fore_color.rgb = color
    shape.line.fill.background()
    return shape

def make_content_slide(slide, title_text, page_num=None):
    set_slide_bg(slide, BG_CREAM)
    # Top accent bar
    add_rect(slide, Inches(0), Inches(0), prs.slide_width, Inches(0.08), BURGUNDY)
    # Left vertical accent
    add_rect(slide, Inches(0.6), Inches(0.6), Pt(4), Inches(2.0), GOLD)
    # Title
    add_textbox(slide, Inches(1.0), Inches(0.7), Inches(10), Inches(1.0),
                title_text, font_size=32, color=DARK_BROWN, bold=True)
    # Decorative line under title
    add_decorative_line(slide, Inches(1.0), Inches(1.5), Inches(3.0), GOLD)
    # Page number
    if page_num:
        add_textbox(slide, Inches(12.0), Inches(7.0), Inches(1.0), Inches(0.4),
                    str(page_num), font_size=12, color=LIGHT_GOLD, alignment=PP_ALIGN.RIGHT)

# ═══════════════════════════════════════════════
# Slide 1: Title
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])  # Blank
set_slide_bg(slide, BG_CREAM)

# Large decorative rectangle top
add_rect(slide, Inches(0), Inches(0), prs.slide_width, Inches(0.12), BURGUNDY)

# Decorative corner element top-left
add_rect(slide, Inches(0.8), Inches(0.8), Inches(2.5), Pt(3), GOLD)

# Main title
add_textbox(slide, Inches(1.2), Inches(1.8), Inches(11), Inches(1.2),
            '药 学 专 业 介 绍', font_size=48, color=DARK_BROWN, bold=True,
            alignment=PP_ALIGN.CENTER)

# Decorative line under title
add_decorative_line(slide, Inches(5.2), Inches(3.1), Inches(3.0), GOLD, Pt(2))

# Subtitle
add_textbox(slide, Inches(1.2), Inches(3.5), Inches(11), Inches(0.8),
            'Pharmacy  |  天津大学', font_size=24, color=GOLD, bold=False,
            alignment=PP_ALIGN.CENTER)

# Self-introduction on title slide
add_textbox(slide, Inches(1.2), Inches(4.6), Inches(11), Inches(0.6),
            '孙嘉彦  ·  大一  ·  药学专业', font_size=20, color=BURGUNDY, bold=False,
            alignment=PP_ALIGN.CENTER)

# Bottom decorative bar
add_rect(slide, Inches(0), Inches(7.2), prs.slide_width, Inches(0.3), BURGUNDY)
add_rect(slide, Inches(0), Inches(7.38), prs.slide_width, Inches(0.12), GOLD)

# ═══════════════════════════════════════════════
# Slide 2: 自我介绍
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
make_content_slide(slide, '自 我 介 绍', page_num='02')

# Content area
content_left = Inches(1.2)
content_top = Inches(2.2)

lines = [
    '我叫孙嘉彦，是一名大一学生，',
    '现就读于天津大学药学专业。',
    '',
    '怀着对生命科学的好奇与对人类健康的使命感，',
    '我踏上了药学这条充满挑战与意义的道路。',
    '',
    '期待在未来四年的学习中，探索药物的奥秘，',
    '为"健康所系，性命相托"的誓言打下坚实的基础。',
]
add_bullet_textbox(slide, content_left, content_top, Inches(10), Inches(4.5),
                   lines, font_size=18, color=DARK_BROWN)

# A small decorative element
add_rect(slide, Inches(1.2), Inches(5.8), Inches(1.5), Pt(2), LIGHT_GOLD)

# ═══════════════════════════════════════════════
# Slide 3: 什么是药学
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
make_content_slide(slide, '药 学 是 什 么', page_num='03')

items = [
    '●  药学（Pharmacy）是一门连接医学与化学的桥梁学科',
    '',
    '●  研究药物的发现、开发、制备、作用机制',
    '    以及在人体内的代谢过程',
    '',
    '●  核心使命：研发安全有效的药物，守护人类健康',
    '',
    '●  涵盖从分子水平的药物设计到临床合理用药',
    '    的全链条知识体系',
]
add_bullet_textbox(slide, Inches(1.2), Inches(2.0), Inches(10), Inches(4.5),
                   items, font_size=18, color=DARK_BROWN)

# ═══════════════════════════════════════════════
# Slide 4: 药学学什么
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
make_content_slide(slide, '药 学 学 什 么', page_num='04')

# Left column
add_textbox(slide, Inches(1.2), Inches(2.0), Inches(5), Inches(0.5),
            '核心课程', font_size=22, color=BURGUNDY, bold=True)

courses_left = [
    '▸ 药物化学         —— 药物的设计与合成',
    '▸ 药剂学              —— 药物剂型与递送',
    '▸ 药理学              —— 药物与机体的相互作用',
    '▸ 药物分析          —— 药物的质量控制',
]
add_bullet_textbox(slide, Inches(1.2), Inches(2.6), Inches(5.5), Inches(3.5),
                   courses_left, font_size=16, color=DARK_BROWN)

# Right column
add_textbox(slide, Inches(7.0), Inches(2.0), Inches(5), Inches(0.5),
            '基础支撑', font_size=22, color=BURGUNDY, bold=True)

courses_right = [
    '▸ 有机化学 / 无机化学',
    '▸ 生物化学与分子生物学',
    '▸ 生理学 / 病理学',
    '▸ 微生物与免疫学',
    '▸ 药事管理学',
]
add_bullet_textbox(slide, Inches(7.0), Inches(2.6), Inches(5.5), Inches(3.5),
                   courses_right, font_size=16, color=DARK_BROWN)

# Bottom note
add_textbox(slide, Inches(1.2), Inches(6.0), Inches(10), Inches(0.8),
            '多学科交叉融合，既需要扎实的化学功底，也需要广阔的医学视野。',
            font_size=14, color=GOLD, alignment=PP_ALIGN.CENTER)

# ═══════════════════════════════════════════════
# Slide 5: 药学发展前景
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
make_content_slide(slide, '药 学 发 展 前 景', page_num='05')

# Three columns layout
col_w = Inches(3.5)
col_gap = Inches(0.4)
col_start = Inches(1.0)

titles = ['新药研发', '临床药学', '监管与产业']
subtitles = ['Drug Discovery', 'Clinical Pharmacy', 'Regulation & Industry']
icons = ['🔬', '🏥', '📋']
details = [
    '创新药物靶点发现\n先导化合物优化\n药物筛选与评价\n生物技术药物',
    '临床合理用药指导\n个体化用药方案\n药物不良反应监测\n药学服务',
    '药品质量监管\n药事法规管理\n医药企业研发管理\n药品注册与审批',
]

for i in range(3):
    x = col_start + i * (col_w + col_gap)
    # Card background
    card = add_rect(slide, x, Inches(2.0), col_w, Inches(4.5), BG_WARM)
    # Top accent on card
    add_rect(slide, x, Inches(2.0), col_w, Inches(0.06), BURGUNDY if i == 0 else GOLD if i == 1 else LIGHT_GOLD)
    # Title
    add_textbox(slide, x + Inches(0.3), Inches(2.3), col_w - Inches(0.6), Inches(0.5),
                titles[i], font_size=20, color=BURGUNDY, bold=True, alignment=PP_ALIGN.CENTER)
    # English subtitle
    add_textbox(slide, x + Inches(0.3), Inches(2.8), col_w - Inches(0.6), Inches(0.4),
                subtitles[i], font_size=12, color=GOLD, alignment=PP_ALIGN.CENTER)
    # Decorative line
    add_decorative_line(slide, x + Inches(1.0), Inches(3.3), Inches(1.5), GOLD)
    # Details
    add_textbox(slide, x + Inches(0.3), Inches(3.6), col_w - Inches(0.6), Inches(2.5),
                details[i], font_size=14, color=DARK_BROWN, alignment=PP_ALIGN.CENTER)

# ═══════════════════════════════════════════════
# Slide 6: 为什么选择天大药学
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
make_content_slide(slide, '为 什 么 选 择 天 大 药 学', page_num='06')

items = [
    '●  天津大学药学学科依托学校强大的工科与理科背景，'
    '注重学科交叉与创新',
    '',
    '●  拥有高水平的科研平台和师资力量，'
    '为学生提供前沿的科研训练',
    '',
    '●  坚持"以人为本"的培养理念，'
    '注重学生的个性化发展与国际化视野',
    '',
    '●  地处天津，毗邻北京，'
    '产业资源丰富，实习与就业机会众多',
]
add_bullet_textbox(slide, Inches(1.2), Inches(2.0), Inches(10), Inches(4.5),
                   items, font_size=18, color=DARK_BROWN)

# ═══════════════════════════════════════════════
# Slide 7: Thank You
# ═══════════════════════════════════════════════
slide = prs.slides.add_slide(prs.slide_layouts[6])
set_slide_bg(slide, BG_CREAM)

add_rect(slide, Inches(0), Inches(0), prs.slide_width, Inches(0.12), BURGUNDY)

add_textbox(slide, Inches(1.2), Inches(2.5), Inches(11), Inches(1.0),
            '感 谢 聆 听', font_size=44, color=DARK_BROWN, bold=True,
            alignment=PP_ALIGN.CENTER)

add_decorative_line(slide, Inches(5.2), Inches(3.6), Inches(3.0), GOLD, Pt(2))

add_textbox(slide, Inches(1.2), Inches(4.0), Inches(11), Inches(0.8),
            '孙嘉彦  ·  天津大学  ·  药学专业', font_size=20, color=GOLD,
            alignment=PP_ALIGN.CENTER)

add_textbox(slide, Inches(1.2), Inches(4.8), Inches(11), Inches(0.6),
            '愿以药为舟，载人间安康', font_size=18, color=BURGUNDY,
            alignment=PP_ALIGN.CENTER)

add_rect(slide, Inches(0), Inches(7.2), prs.slide_width, Inches(0.3), BURGUNDY)
add_rect(slide, Inches(0), Inches(7.38), prs.slide_width, Inches(0.12), GOLD)

# ── Save ──
output_path = os.path.expanduser(r'C:\Users\ricky\Desktop\six\药学专业介绍_孙嘉彦.pptx')
prs.save(output_path)
print(f'PPT saved to: {output_path}')
