import React, { Component } from "react";
import './css/NavHeader.css';

class Navi extends Component {
    render = () => (
        <header>
            <a href="/" className="brand"><span lang="ja">漢字</span> Kanji Vocabulary Game</a>
            <nav>
                <a href="/">Home</a>
                <a href="https://github.com/mmracho/mmracho.github.io">About</a>
                <a href="https://github.com/mmracho">GitHub</a>
            </nav>
        </header>
    );
}

export default Navi;
