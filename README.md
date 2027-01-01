# Choice Story Engine

选项式剧情游戏的小框架：玩家看图、读对白、点选项，走到故事的不同节点。

**▶ [在线试玩样例](https://loolos.github.io/choicestory/)** · 打开后选“样例章节”，剧本是 [story/00-sample.txt](story/00-sample.txt)

**📖 [开发教程](docs/guide.md)** · 第一次用从这里开始：从准备、写剧本、加图片到发布，一步步做出自己的剧情游戏

其他文档：[剧本语法](docs/script.md) · [数据格式和接口](docs/data-format.md)

- 剧本是纯文本，不用写代码
- 可以有多个章节，都列在标题页上，从哪一章开始都行
- 没有依赖，双击 `index.html` 就能玩，也能直接放到 GitHub Pages
- 自带测试，保证每个节点、每个选项都走得到

## 玩家能用的功能

| 功能 | 说明 |
|---|---|
| 存档 | 6 个手动档，加自动存档。剧本改了，旧存档仍能读，会退回所在节点的开头 |
| ◀ 后退 | 退一句（← 键） |
| ⏪ 上个选择 | 退回上一次做选择的地方重新选（↑ 键），可以连续退，到了结局也能用 |
| ↶ 重选 | 列出之前所有的选择，挑一个回去 |
| ★ ◐ ✓ | 选项的标记：没走过 / 走过但后面还有没到过的 / 后面全走完了 |
| 选项很多时 | 放不下的选项可以上下拖动：手机用手指滑，电脑按住鼠标拖或用滚轮；边缘变淡表示那边还有 |
| ✦ CG 鉴赏 | 看过的全屏图和动画会收进图库，没看过的显示“？”。可以按章节筛选、调缩略图大小，动画能暂停和逐帧看 |
| ⬇ 离线版 | 点一下下载到本机，没有网络也能玩；有更新会提示，点了才更新，存档不受影响 |
| 自动播放 | 点“自动”后旁边会出现倍速，1× 到 8×，打字和停顿一起加快，随时能改，下次打开还记得 |
| 其他 | 打字速度、跳过已读、对白回看、隐藏界面看图、结局和节点进度、手机可玩 |

快捷键：空格 / 回车 下一句，1–9 选选项，← 后退，↑ 上个选择，H 隐藏界面，L 回看。图库里：← → 换图，空格 播放 / 暂停，`,` `.` 逐帧，Esc 返回；手机上左右滑动换图。

## 快速开始

需要 Python 3.9 以上，只在编译时用到，玩的人不需要。

```
python tools/build.py     编译剧本
python tools/reach.py     检查每个节点都走得到
```

然后双击 `index.html`。自带三个示例章节：

| 文件 | 内容 |
|---|---|
| `story/00-sample.txt` | 样例章节，边玩边介绍每个功能，注释最全，**写新章节时复制它来改** |
| `story/01-night.txt` | 一个只用选项的小故事 |
| `story/02-letter.txt` | 演示变量和上锁的选项 |

## 写自己的故事

这里是简要步骤，详细做法见 [开发教程](docs/guide.md)。

1. 删掉 `story/` 里的 `.txt` 和 `assets/` 里的示例素材。
2. 改 `story/config.json`：

   ```json
   {
     "id": "my-story",
     "title": "我的故事",
     "sub": "标题下面的小字",
     "player": "我",
     "askName": true,
     "speakers": {
       "我":   { "side": "left",  "sprite": "me" },
       "小雨": { "side": "right", "sprite": "yu" }
     }
   }
   ```

   `id` 是存档的名字，发布后不要改，改了玩家的存档就读不到了。`player` 是主角在剧本里的称呼，`askName` 为 `true` 时玩家可以自己起名。

3. 在 `story/` 里新建 `01-xxx.txt`，一个文件是一章，按文件名排序。每章都会自动出现在标题页上，互相独立，不需要先玩完前一章：

   ```
   @title 第一章
   @end good 好结局 | 你们一起回家了。

   # start
   放学了，外面在下雨。
   小雨[smile]：要不要一起走？
   ? 好啊 -> together
   ? 我再等等 -> wait

   # together
   @finish good

   # wait
   雨越下越大。
   @goto start
   ```

4. 把图片和声音放进 `assets/`，文件名就是剧本里用的名字：

   | 文件夹 | 放什么 | 剧本里怎么用 |
   |---|---|---|
   | `assets/bg/` | 背景 | `@bg 名字` |
   | `assets/sprite/` | 立绘，命名为 `前缀_表情` | `小雨[smile]：…` 用的是 `yu_smile` |
   | `assets/cg/` | 全屏图 | `@cg 名字` |
   | `assets/audio/` | 音乐和音效 | `@bgm 名字`、`@se 名字` |

   图片支持 webp、png、jpg、svg、gif；声音支持 mp3、ogg、wav、m4a。

5. 边写边试用 `python tools/build.py --draft`，缺素材也能编译；写完用不带 `--draft` 的正式编译，再跑 `reach.py`。

完整语法见 [docs/script.md](docs/script.md)。

### CG 鉴赏

不用另外做什么：剧本里用 `@cg` 和 `@anim` 显示过的图，编译时会自动收进图库。想调整的话，在 `config.json` 里加 `gallery`，每一项都可以省略：

```json
"gallery": {
  "titles": { "letter": "旧信", "flicker": "闪烁的灯" },
  "hide": ["white"],
  "extra": ["artwork1"],
  "unlockAll": false
}
```

| 设置 | 作用 |
|---|---|
| `titles` | 图的名字，不写就显示文件名。动画写不带编号的名字，例如 `flicker0`–`flicker3` 写 `flicker` |
| `hide` | 不收进图库的图，例如纯色底图 |
| `extra` | 剧本里没用到、但想放进图库的图，放在 `assets/cg/`，一开始就能看 |
| `unlockAll` | `true` 表示全部直接开放，不用先在故事里看到 |

不想要图库，写 `"gallery": false`。

## 文件

```
index.html            页面
engine/story.js       引擎
engine/story.css      样式，换配色改最上面几个变量
engine/offline.js     离线下载和更新（可以不用）
sw.js                 离线缓存，必须和 index.html 放在一起
icons/                桌面图标，换成自己的，文件名不变
manifest.json         桌面图标的设置，编译时自动生成
story/                剧本和设置（你写的）
assets/               图片和声音（你放的）
data/                 编译结果，不要手改，但要一起提交到仓库
tools/build.py        编译和检查剧本
tools/reach.py        节点可达测试
tools/browser_test.py 真浏览器测试，改过引擎后跑
docs/                 开发教程、剧本语法、数据格式和接口
```

## 测试

**`reach.py`** 从开头把能选的都选一遍，给每个节点和选项找一条真实路线，还会查卡死、死循环和走不到结局的地方。想知道怎么走到某个节点：

```
python tools/reach.py 01-night --path light
```

**`browser_test.py`** 在真的 Chrome 里把这些路线走一遍，每个选项点完都退回来核对。需要先 `pip install playwright`，并装有 Chrome：

```
python tools/reach.py --json paths.json
python tools/browser_test.py paths.json
```

它还会检查图库能不能全部解锁：解锁不了的图，就是剧本写了、但玩家其实看不到的。

两个测试都只看结构，不看文字和图片内容。

## 离线下载和更新

标题页下方的按钮，要通过 https 网址或 localhost 打开才会出现，直接双击 `index.html` 时没有。

- **下载离线版**：把整个故事存到本机。中断了，再点一次接着下。
- **有更新，点此更新**：下载过的人，打开网页时会自动检查；点了才更新，只下载变动的文件。全部下载并核对无误后才替换，不会出现一半新一半旧。
- **检查更新、重新加载、删除离线文件**：手动操作，旁边显示版本号。
- 没下载过的人始终看到最新的网页。网页开着时出了新版，会提示刷新。
- 手机上可以“添加到主屏幕”，像应用一样打开。第一次从桌面图标打开时会自动下载。

检查更新只读一份清单 `data/files.json`，由 `build.py` 生成，所以**改了任何文件，包括图片，都要重新运行 `build.py`**，不然玩家收不到更新。用下面的自动发布就不用管。

不想要这个功能：删掉 `index.html` 里 `StoryOffline.attach(game)` 那一行。玩家已经下载过离线版的话，不要直接去掉，否则他们会停在旧版。

## 发布

整个文件夹都是静态文件，放到任何网页空间都行。`python tools/build.py --site _site` 会把需要发布的文件整理到 `_site`。

用 GitHub Pages：在仓库的 Settings → Pages 里，把 Source 选成 GitHub Actions。之后每次推送到 `main`，`.github/workflows/pages.yml` 会自动编译剧本、跑节点测试，通过后发布；没通过就不发布，网页保持原样。

## 现在没有的

- 存档只在玩家自己的浏览器里，不会同步到别的设备。
- 变量不会从一章带到下一章。
