# 字体许可

`assets/ashen-serif.woff` 是从系统提供的 `NotoSerifCJK-Regular.ttc` 中简体中文字体（font_number = 2）制作的字符子集，内部名称改为 **Ashen Serif**。它收录原版采集的 1,584 个码点。之后新增且超出原字集的汉字仍使用系统字体回退。

字体依据 **SIL Open Font License 1.1** 再分发。完整字体许可与原字体版权声明见 `NotoSerifCJK-OFL-1.1.txt`。`Noto-CJK-system-copyright.txt` 是系统字体包原版权文件的逐字复制，包含 Debian 打包信息；其中打包脚本的 GPL 条目不表示本游戏代码或图像使用 GPL。

早期 WOFF 的生成脚本为 `tools/subset_font.py`，历史字集记录见 `tests/font-coverage.json`。

V7.5 的 `assets/fonts/ashen-*.woff2` 均从上述 Ashen Serif 本地 WOFF 切分而来，沿用 SIL Open Font License 1.1 和 © 2017–2024 Adobe 的原始声明。每个分包保留字体内许可信息，完整许可亦随发布包分发。没有加入外部字形或远程字体服务。

开发环境使用 fontTools 4.60.2，Brotli 1.2.0。运行 `python3 tools/split-ashen-font.py` 生成分包和 `src/ui/ashen-fonts.css`，再用 `python3 tools/split-ashen-font.py --check` 核对轮廓、字宽、字符覆盖与版权声明。若 Python 未安装 Brotli 扩展，脚本会使用现有 Node 的内置 Brotli 编解码器。游戏运行和常规构建直接读取预制文件。


## 2.0 运行框架

Phaser 4.2.1、React 19.3.1 与 ReactDOM 19.3.1 的随包 MIT 许可证分别保存为 Phaser-MIT.txt、React-MIT.txt 与 ReactDOM-MIT.txt。运行依赖版本及校验由 package-lock.json 记录。游戏参考媒体仅用于研究，未作为产品资源分发。
