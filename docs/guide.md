# 开发教程：用这个框架做一个剧情游戏

写给要往框架里填内容的人。不需要会编程，会改文本文件就行。

- 只想查某个写法：看 [剧本语法](script.md)
- 想改引擎或接到别的程序：看 [数据格式和接口](data-format.md)

## 先弄懂三个概念

- **节点**：故事里的一小段，有文字、画面，结尾决定接下来去哪里。
- **选项**：玩家点的按钮，每个选项通向一个节点。
- **章节**：一个 `.txt` 文件，里面是一组节点。每章都列在标题页上，可以单独开始。

你要做的就是：写节点，用选项把它们连起来，再配上图和声音。存档、后退、重选、图库、离线下载，框架都做好了。

## 你会改到的文件

| 位置 | 放什么 | 要不要改 |
|---|---|---|
| `story/config.json` | 游戏名字、角色 | 要 |
| `story/*.txt` | 剧本 | 要 |
| `assets/` | 图片和声音 | 要 |
| `icons/` | 手机桌面图标 | 建议换成自己的 |
| `engine/`、`tools/`、`sw.js`、`index.html` | 框架本身 | 一般不用 |
| `data/`、`manifest.json` | 自动生成 | 不要手改 |

## 第 1 步：准备

1. 装 [Python](https://www.python.org/downloads/) 3.9 以上。Windows 安装时勾选 “Add Python to PATH”。
2. 拿到框架：

   ```
   git clone https://github.com/loolos/choicestory my-game
   cd my-game
   ```

   不用 git 的话，在 GitHub 页面点 Code → Download ZIP，解压即可。
3. 试一下能不能编译：

   ```
   python tools/build.py
   ```

   最后一行出现“版本 …，离线文件 … 个”就是成功了。双击 `index.html` 可以看到示例。

以后所有命令都在这个文件夹里运行。

## 第 2 步：清掉示例

删除 `story/` 里的三个 `.txt`，以及 `assets/` 四个子文件夹里的文件。文件夹本身留着。

想留着参考的话，把 `00-sample.txt` 移到别处，它的注释最全。

## 第 3 步：填游戏信息

把 `story/config.json` 换成自己的内容：

```json
{
  "id": "rainy-day",
  "title": "雨天的书店",
  "sub": "一个小故事",
  "player": "我",
  "askName": true,
  "speakers": {
    "我":   { "side": "left",  "sprite": "me" },
    "店长": { "side": "right", "sprite": "owner" }
  }
}
```

| 项目 | 说明 |
|---|---|
| `id` | 存档靠它识别，只能用英文、数字、`-` 和 `_`。**发布后不要改**，改了玩家的存档就读不到了 |
| `title`、`sub` | 标题页上的大字和小字 |
| `player` | 主角在剧本里的称呼 |
| `askName` | `true`：玩家可以起名，主角的名牌会显示这个名字 |
| `speakers` | 所有会说话的角色。`side` 是站左边还是右边，`sprite` 是立绘文件名的开头 |

每加一个新角色，都要先在 `speakers` 里登记。

## 第 4 步：先画路线，再写字

动笔前先在纸上画出节点和箭头，分支多了也不会乱。例如：

```
start ─┬─ 进去躲雨 → inside ─┬─ 翻翻那本旧书 → book ──→ 结局：旧书
       │                     └─ 和店长聊天 ──→ talk ──→ 回到 inside
       └─ 淋着雨回家 → home ──→ 结局：感冒
```

常用的三种结构：

- **分叉**：两个选项，去两个不同的节点。
- **汇合**：几条路最后 `@goto` 到同一个节点。适合“过程不同，结果一样”。
- **大厅**：一个可以反复回来的菜单，看完一处就 `@goto` 回来，像上面的 `inside`。适合探索。

## 第 5 步：写第一章

新建 `story/01-bookshop.txt`，用 UTF-8 保存：

```
@title 第一章 · 躲雨
@sub 约 2 分钟
@start start
@end book 旧书 | 你把那本书带回了家。扉页上写着你的名字。
@end cold 感冒 | 第二天，你请了病假。

# start
雨突然下大了。街角有一家没见过的书店。
? 进去躲雨 -> inside
? 淋着雨回家 -> home

# inside
店长：欢迎光临。随便看，{name}。
我：……你怎么知道我的名字？
? 翻翻那本旧书 -> book
? 和店长聊天 -> talk

# talk
店长：这家店只在下雨天开门。
@goto inside

# book
书很旧，纸已经发黄了。
@finish book

# home
你一路跑回家，全身都湿透了。
@finish cold
```

记住四条就够写了：

1. `# 名字` 开始一个新节点。
2. 直接写一行是旁白；`名字：` 开头是对白，冒号用中文的。
3. `? 文字 -> 节点名` 是选项，可以连写几行。
4. 每个节点的结尾必须是选项、`@goto 节点名` 或 `@finish 结局名`。

## 第 6 步：编译、检查、试玩

```
python tools/build.py --draft
python tools/reach.py
```

然后双击 `index.html`，或者刷新已经打开的网页。

- `build.py` 检查写法，出错会告诉你是哪个文件第几行。**每次改完剧本都要重新编译**，不然网页上还是旧的。
- `--draft` 表示还缺图也能编译。全部完成后，用不带 `--draft` 的再编译一次。
- `reach.py` 检查有没有走不到的节点、选不了的选项和死路，要显示“通过”。

想直接看某个节点要怎么走：

```
python tools/reach.py 01-bookshop --path book
```

## 第 7 步：加图片和声音

把文件放进对应的文件夹，再在剧本里写上名字（不带后缀）：

| 放在 | 剧本写法 | 建议 |
|---|---|---|
| `assets/bg/shop.webp` | `@bg shop` | 横图，1280×720 以上，会自动铺满 |
| `assets/sprite/owner_smile.png` | `店长[smile]：欢迎光临。` | 透明背景的半身或全身像，同一角色各表情尺寸一致 |
| `assets/cg/oldbook.webp` | `@cg oldbook`，不用了写 `@cg off` | 重要场面的大图，会自动进图库 |
| `assets/audio/rain.mp3` | `@bgm rain` 循环播放，`@se rain` 响一次 | 背景音乐剪成能首尾相接的 |

加好以后，`inside` 这一段可能是这样：

```
# inside
@bg shop
@bgm rain
@show left me_normal
店长[smile]：欢迎光临。随便看，{name}。
```

要点：

- 立绘的文件名是“`sprite` 开头 + `_` + 表情”，所以 `店长[smile]` 用的是 `owner_smile`。
- 背景、立绘、大图和音乐会一直保持，直到你换掉或关掉。换场景时记得 `@show right -` 让人离开。
- `@cg` 后面要有一句文字或选项，玩家才看得到这张图。
- 大图建议用 webp，体积小，离线下载也快。

图库里显示的名字，在 `config.json` 里设置，见 [README 的“CG 鉴赏”](../README.md#cg-鉴赏)。

## 第 8 步：需要记住玩家做过什么时

先试试只用节点：拿到钥匙以后，走到“有钥匙版”的节点就行。分支多到写不过来，再用变量：

```
@var key=0

# room
? 找找抽屉 -> drawer [if key==0]
? 开门 -> open [if key==1] [lock 需要：钥匙]
? 离开 -> leave

# drawer
@set key=1
@note 得到钥匙
抽屉里有一把钥匙。
@goto room
```

`[if]` 是出现的条件；加上 `[lock]`，条件不够时会显示成上锁的灰色选项。玩家后退时，变量也会跟着退回，不用你处理。

## 第 9 步：发布到网上

1. 在 GitHub 新建一个仓库，把文件夹推上去：

   ```
   git remote set-url origin https://github.com/你的名字/你的仓库
   git add -A
   git commit -m "My story"
   git push -u origin main
   ```

   下载 ZIP 的话，先运行 `git init -b main`，再把第一行的 `set-url` 换成 `add`。
2. 在仓库的 Settings → Pages，把 Source 选成 **GitHub Actions**。
3. 到 Actions 页面等它变成绿色的勾。如果第一次推送时还没设置 Pages，那次会失败，点 Re-run 重跑一次就好。
4. 打开 `https://你的名字.github.io/你的仓库/`。

以后改完推送就行，会自动编译、检查、发布。检查不通过就不会发布，网上还是原来的版本。

记得把 `README.md` 换成你自己游戏的介绍，里面的试玩链接指向的是框架的示例。

不用 GitHub 的话，运行 `python tools/build.py --site _site`，把 `_site` 里的文件传到任何网页空间。

## 第 10 步：发布以后再修改

| 改什么 | 会不会影响玩家 |
|---|---|
| 改文字、加节点、加章节、换图 | 放心改。旧存档会退回所在节点的开头 |
| 改节点名、删节点 | 存在那个节点的存档，会从这一章开头重来；那个节点的“走过”标记也会丢 |
| 改章节文件名 | 这一章的存档和进度会丢。一定要改的话，在文件里写 `@id 原来的文件名` |
| 改 `config.json` 的 `id` | 所有存档都会丢，不要改 |

下载过离线版的玩家会看到“有更新”，点了才会换成新版。

## 常见问题

| 看到什么 | 怎么办 |
|---|---|
| `节点 x 结尾没有 @goto、选项或 @finish` | 这一段写完没说去哪里，补上一种结尾 |
| `节点 x 跳到不存在的 y` | 节点名写错了，或者还没写 |
| `没有任何选项通向节点 x` | 写了但没连上，加一个选项或 `@goto` |
| `没有登记这个说话人` | 在 `config.json` 的 `speakers` 里加上 |
| `缺素材` | 文件没放、放错文件夹或名字不一致（区分大小写）。先用 `--draft` 也行 |
| `选项写错` | 检查箭头是不是 `->`，前后有没有空格，`?` 是不是英文的 |
| 对白变成了旁白 | 名字没登记，或者冒号用了英文的 `:` |
| `config.json` 报 `JSONDecodeError` | 少了或多了逗号、引号。最后一项后面不能有逗号 |
| 网页没有变化 | 忘了重新编译，或者需要按 Ctrl+F5 刷新 |
| 没有“下载离线版”按钮 | 直接双击打开时没有。运行 `python -m http.server`，再打开 `http://localhost:8000` |
| 在 `localhost` 一直看到旧内容 | 之前在这里下载过离线版，点“删除离线文件” |
| 提示找不到 `python` | Windows 上试试 `py tools/build.py` |

## 换外观

- **配色**：改 `engine/story.css` 最上面的几个颜色。
- **按钮文字或换语言**：在 `index.html` 的 `StoryEngine.mount` 里传 `text`，见[接口说明](data-format.md#接口)。
- **桌面图标**：替换 `icons/` 里的三张图，文件名和尺寸不变。

## 发布前检查

- [ ] `python tools/build.py`（不带 `--draft`）没有报错
- [ ] `python tools/reach.py` 显示“通过”
- [ ] 每个结局都自己玩到过一次
- [ ] 手机上看过，文字没有被立绘或大图挡住
- [ ] 图片和音乐都有使用权
- [ ] `README.md`、图标和 `id` 都换成了自己的
