# 本地文生图模型与脚本速查

## 关键路径

当前项目：

```text
G:/it/small_produce/capture_fish
```

ComfyUI：

```text
G:/study/ai/software/ComfyUI-WAN2.1/ComfyUI
```

ComfyUI Python：

```text
G:/study/ai/software/ComfyUI-WAN2.1/python/python.exe
```

ComfyUI API：

```text
http://127.0.0.1:8188
```

ComfyUI checkpoint 模型目录：

```text
G:/study/ai/software/ComfyUI-WAN2.1/ComfyUI/models/checkpoints
```

项目模型目录：

```text
G:/it/small_produce/capture_fish/models
```

## 当前已知文生图模型

ComfyUI checkpoints：

```text
Anything-V3.0-pruned-fp16.safetensors
majicmix realistic 麦橘写实_v7.safetensors
sd_xl_base_1.0.safetensors
```

项目本地 Hugging Face 模型：

```text
models/hidream-o1-image
```

HiDream-O1-Image 的详细说明：

```text
models/hidream-o1-image/USAGE_LOCAL.md
```

## 常用脚本

列出本地模型：

```bash
"G:/study/ai/software/ComfyUI-WAN2.1/python/python.exe" tools/local_image_models/list_local_models.py
```

通过 ComfyUI 生成文生图：

```bash
"G:/study/ai/software/ComfyUI-WAN2.1/python/python.exe" tools/local_image_models/comfyui_t2i.py \
  --model "sd_xl_base_1.0.safetensors" \
  --prompt "single giant shark, full body side view, facing right, photorealistic 3D rendered arcade fishing game creature, glossy wet skin, cinematic underwater rim lighting, clean pale cyan background, sharp focus, high detail" \
  --negative "text, watermark, logo, cropped body, multiple animals, collage, grid, pedestal, stand, floor, blurry, deformed" \
  --width 1024 \
  --height 512 \
  --steps 28 \
  --cfg 7.0 \
  --seed 123456 \
  --prefix "claude_t2i/shark_test"
```

脚本会输出生成图片的真实路径，通常在：

```text
G:/study/ai/software/ComfyUI-WAN2.1/ComfyUI/output/...
```

## 模型选择建议

- `sd_xl_base_1.0.safetensors`：通用高清文生图，适合现在生成游戏鱼、地图、炮塔等素材。
- `Anything-V3.0-pruned-fp16.safetensors`：偏二次元/插画。
- `majicmix realistic 麦橘写实_v7.safetensors`：偏写实人物/实景，不一定适合游戏 sprite。
- `models/hidream-o1-image`：HiDream-O1-Image 权重目录，不是 ComfyUI checkpoint；需要官方推理代码，不直接走 `CheckpointLoaderSimple`。

## 捕鱼游戏素材提示词模板

通用质量方向：优先使用 `photorealistic 3D rendered arcade fishing game asset`、`glossy wet skin`、`realistic subsurface scattering`、`cinematic underwater rim lighting`、`sharp focus`、`high contrast readable silhouette`。避免生成平面图标、玩具质感、贴纸、底座、展示台或 UI 卡片。

### 鱼类 sprite

```text
single [fish species], full body side view, facing right, photorealistic 3D rendered arcade fishing game creature, vivid glossy wet skin and scales, realistic subsurface scattering, detailed fins, cinematic underwater blue rim lighting, high contrast readable silhouette, centered composition, isolated on clean pale cyan background, AAA mobile game asset, sharp focus, high detail
```

负面词：

```text
text, watermark, logo, label, cropped body, cut off tail, multiple animals, duplicate subject, collage, grid, split body, ghosting, pedestal, stand, floor, ground, reflection, shadow on floor, front view, top view, flat 2d icon, simple geometric placeholder, plastic toy, blurry, low resolution, extra limbs, extra fins, deformed anatomy, broken silhouette
```

### 深海 / 礁石地图

```text
top-down photorealistic 3D arcade fishing game arena, ultra high definition deep sea reef, layered coral and rocks around the border, clean readable playable center, cinematic underwater volumetric light rays, realistic caustics, rich details around edges, blue-green depth atmosphere, no characters, no text, no UI, 16:9
```

负面词：

```text
text, watermark, logo, characters, people, fish crowd in center, cluttered center, blurry, low resolution, flat geometric placeholder
```

### 炮塔 / cannon

```text
futuristic ocean themed fishing cannon turret, photorealistic 3D game asset, polished metal, glass lens and crystal energy core, premium arcade machine design, centered, clean background, strong readable silhouette, high detail, no text
```

负面词：

```text
ugly artifacts, simple geometric placeholder, flat 2d icon, plastic toy, text, watermark, cropped, low resolution, blurry, weak silhouette
```

## HiDream-O1-Image 使用提醒

HiDream-O1-Image 是 Hugging Face transformers 模型目录，不是普通 `.safetensors` checkpoint。

要用它推理，先安装官方代码：

```bash
mkdir -p tools
cd tools
git clone https://github.com/HiDream-ai/HiDream-O1-Image.git
cd HiDream-O1-Image
"G:/study/ai/software/ComfyUI-WAN2.1/python/python.exe" -m pip install -r requirements.txt
```

如果 Windows 装不了 `flash-attn`，按官方说明把：

```text
tools/HiDream-O1-Image/models/pipeline.py
```

里的：

```python
"use_flash_attn": True
```

改成：

```python
"use_flash_attn": False
```

文生图示例：

```bash
"G:/study/ai/software/ComfyUI-WAN2.1/python/python.exe" tools/HiDream-O1-Image/inference.py \
  --model_path models/hidream-o1-image \
  --prompt "single giant fantasy shark, full body side view, facing right, photorealistic 3D rendered arcade fishing game creature, glossy wet skin, cinematic underwater rim lighting, sharp focus, high detail" \
  --output_image results/hidream_test.png \
  --height 1024 \
  --width 1024
```

## 新窗口快速入口

新开的 Claude 窗口可以直接说：

```text
使用 local-image-models skill，帮我用本地 ComfyUI/SDXL 生成捕鱼游戏素材。
```

或者让 Claude 读取：

```text
docs/local-image-models.md
```
