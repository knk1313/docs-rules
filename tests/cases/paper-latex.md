# 論文のケース（LaTeX）

[rules/paper.md](../../skills/docs-rules/rules/paper.md)のルールを、LaTeXの原稿で確かめる誤例（ng）と正例（ok）。本文を取り出して検査するルールの例も、ここに置く。書き方は[README.md](README.md)を参照。

## PCK-001

```latex ng
\begin{figure}[t]
\centering
\includegraphics{flow.pdf}
\end{figure}
```

```latex ng
\begin{figure}[t]
\centering
\caption{流れ}
\includegraphics{flow.pdf}
\end{figure}
```

```latex ok
\begin{figure}[t]
\centering
\includegraphics[width=0.8\linewidth]{flow.pdf}
\caption{流れ}\label{fig:flow}
\end{figure}
\begin{table}[t]
\centering
\caption[短い題]{結果}
\begin{tabular}{lr}
手法 & 値 \\
\end{tabular}
\end{table}
% \begin{figure}\end{figure}
```

## PCK-002

```latex ng
\begin{document}
流れを示す。
\begin{figure}[t]
\centering
\includegraphics{flow.pdf}
\caption{流れ}\label{fig:flow}
\end{figure}
\end{document}
```

```latex ng
\begin{document}
図\ref{fig:none}に示す。
\end{document}
```

```latex ok
\begin{document}
\section{はじめに}\label{sec:intro}
\cref{fig:flow,sec:intro}に示す。
\begin{figure}[t]
\centering
\includegraphics{flow.pdf}
\caption{流れ}\label{fig:flow}
\end{figure}
\end{document}
```

章だけの原稿は、参照先がほかのファイルにあるかもしれないため、突き合わせない。

```latex ok
図\ref{fig:other}に示す。
```

## PCK-004

```latex ng
データは12000文である。
```

```latex ok
データは12,000文である。$N=12000$とし、\num{12000}と書く。\vspace{1000pt} % 12000文
```

## PCK-005

```latex ng
\begin{tabular}{lc}
\toprule
手法 & 正解率 \\
\midrule
既存 & 0.80 \\
提案 & \textbf{0.85} \\
\bottomrule
\end{tabular}
```

```latex ok
\begin{tabular}{l*{2}{r}S}
手法 & 正解率 & 件数 & 時間 \\ \hline
\multicolumn{4}{c}{日本語} \\
既存 & 0.80 & 10 & 1.0 \\[2pt]
提案 & $\mathbf{0.85}$ & 1,200 & 2.0 \\
\end{tabular}
```

## PCK-006

```latex ng
\begin{tabular}{lr}
手法 & 正解率 \\
既存 & 0.8 \\
提案 & 0.85 \\
\end{tabular}
```

```latex ok
\begin{tabularx}{\linewidth}{Xr}
手法 & 正解率 \\
既存 & 80.0\% \\
比較 & -- \\
提案 & 85.5\% \\
\end{tabularx}
```

## PCK-007

```latex ng
既存の手法は、\textbf{計算量}が問題である。
```

```latex ok
既存の手法は、\textbf{計算量}が大きく、長い文書を処理できない。
```

## PCK-008

```latex ng
\begin{filecontents}{refs.bib}
@article{yamada2024, author={山田太郎}, title={文書の校正}, journal={言語研究}, pages={1--8}, year={2024}}
\end{filecontents}
\begin{document}
先行研究がある\cite{yamada2024,suzuki2024}。
\bibliography{refs}
\end{document}
```

```latex ng
\begin{document}
先行研究がある\cite{yamada2024}。
\begin{thebibliography}{9}
\bibitem{yamada2024} 山田太郎. 文書の校正. 言語研究, pp. 1--8, 2024.
\bibitem{suzuki2024} 鈴木花子. 文書の評価. 言語研究, pp. 9--16, 2024.
\end{thebibliography}
\end{document}
```

```latex ok
\begin{filecontents}{refs.bib}
@article{yamada2024, author={山田太郎}, title={文書の校正}, journal={言語研究}, pages={1--8}, year={2024}}
@book{unused2024, author={鈴木花子}, title={文書の評価}, year={2024}}
\end{filecontents}
\begin{document}
\newcommand{\see}[1]{\cite{#1}}
先行研究がある\citep[p.~3]{yamada2024}。
\bibliographystyle{jplain}
\bibliography{refs}
\end{document}
```

## PCK-009

```latex ng
\begin{filecontents}{refs.bib}
@inproceedings{yamada2024, author={山田太郎}, title={{BERT}による校正}, booktitle={言語処理学会}, year=2024}
\end{filecontents}
\begin{document}
先行研究がある\cite{yamada2024}。
\bibliography{refs}
\end{document}
```

```latex ok
\begin{filecontents}{refs.bib}
@inproceedings{yamada2024,
  author = "山田太郎 and 鈴木花子",
  title = {{BERT}による校正},
  booktitle = {言語処理学会},
  pages = {1--8},
  year = 2024
}
@article{smith2023, author={A. Smith}, title={Proofreading}, journal={arXiv preprint arXiv:2301.12345}, year={2023}}
\end{filecontents}
\begin{document}
先行研究がある\cite{yamada2024, smith2023}。
\bibliography{refs}
\end{document}
```

## PCK-010

```latex ng
\section{提案手法}
\subsection{概要}
入力を分ける。
\section{評価実験}
\includegraphics{result.pdf}
```

```latex ok
\section{提案手法}\label{sec:method}
\subsection{概要}
\includegraphics{flow.pdf}
\section{評価実験}
```

## PCK-011

```latex ng
\begin{tabular}{l|r}
手法 & 値 \\
\end{tabular}
```

```latex ok
\begin{tabular}{@{}lr@{}}
手法 & 値 \\
\end{tabular}
```

## PCK-012

```latex ng
\begin{table}[t]
\caption{結果}\label{tab:a}
\end{table}
```

```latex ok
\begin{table}[t]
\centering
\caption{結果}\label{tab:a}
\end{table}
```

## PCK-013

```latex ng
\begin{figure}[h]
\centering
\caption{流れ}\label{fig:a}
\end{figure}
```

```latex ok
\begin{figure*}[tb]
\centering
\caption{流れ}\label{fig:a}
\end{figure*}
\begin{figure}
\centering
\caption{構成}\label{fig:b}
\end{figure}
```

## NOT-002

キャプション、別行の数式の前後、脚注の前後では、句点の抜けを指摘しない。

```latex ok
損失は次の式で表す。
\begin{equation}
L = x
\end{equation}
ここで$x$は入力である\footnote{詳しくは付録に示す。}。
値は
\[ y = 1 \]
となる。
\begin{figure}[t]
\centering
\caption{手法の概要}\label{fig:a}
\end{figure}
```

```latex ng
設定を変更した．
```

## NOT-022

```latex ng
手法は BERT を使う。
```

```latex ok
手法はBERT~\cite{devlin2019}を使う。
図~\ref{fig:a}に示す。
```

## GRM-023

```latex ng
設定、
記録、
結果、
原因、
対策を書く。
```

```latex ok
設定と記録を書く。
% 設定、記録、結果、原因、対策を書く。
結果も書く。
```
