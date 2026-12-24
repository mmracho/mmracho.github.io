// Practice paper: one character per square.
function Squares({ chars, min = 0 }) {
    return (
        <span className="squares">
            {Array.from({ length: Math.max(min, chars.length) }, (_, index) => <span key={index}>{chars[index]}</span>)}
        </span>
    );
}

export default Squares;
