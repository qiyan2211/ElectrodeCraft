# 物理分析
在电极设计画布下展开「物理分析」，修改膜厚、电阻率。选择间距对照可下载当前设计各样品的理论对照表。材料输入为临时值，未写入设计参数文件，请用 CSV 保存。实验设计工作区的独立实验组不在该表内。

所有路径按均匀矩形导体估算。叉指取汇流条内缘至单指尖端，蛇形取折线中心线，圆形与环形取理想圆弧。无引线及接触修正。叉指电容限 N≥4，采用 Kouwenhoven《Visible to near-infrared kinetic inductance detectors》§3.1.1 式 (3.1)–(3.6)，K 使用模数定义，通过算术几何平均计算。
https://pure.tudelft.nl/ws/portalfiles/portal/230984143/Visible_to_near_infrared_kinetic_inductance_detectors_kkouwenhoven.pdf#page=72

场图独立采用周期薄条带模型。以节距 P 归一化 x、z，k=sin(πw/2P)，复场为 πV/[2P K(√(1−k²)) √(sin²(π(x+iz))−k²)]，取水平分量非负的分支。电势从间隙中心线上 V/2 开始积分。高场区有截色，极窄间隙及近边缘受像素采样限制，有限指条数或较短指条的边缘场不能由该图描述。计算结果不替代实测或完整器件仿真。
