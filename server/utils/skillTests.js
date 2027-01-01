// Curated MCQ bank: [question, options, correctIndex, difficulty]
const B = {
javascript:[
['Which keyword declares a block-scoped variable?',['var','let','function','global'],1,'easy'],
['What does typeof null return?',['"null"','"object"','"undefined"','"number"'],1,'easy'],
['Which method adds an item to the end of an array?',['shift','pop','push','slice'],2,'easy'],
['What is the result of 2 + "2"?',['4','"22"','NaN','Error'],1,'moderate'],
['Which creates a promise that resolves when all promises resolve?',['Promise.race','Promise.all','Promise.any','Promise.allSettled only'],1,'moderate'],
['What does closure capture?',['Only values','Variables from its lexical scope','The DOM','Global object only'],1,'moderate'],
['Event loop: which runs first after sync code?',['setTimeout 0','Promise microtask','requestAnimationFrame','I/O callback'],1,'hard'],
['Object.freeze does what?',['Deep freezes nested objects','Prevents adding/removing/changing top-level properties','Deletes object','Makes it a class'],1,'hard'],
['WeakMap keys must be…',['strings','numbers','objects','symbols only'],2,'hard']],
react:[
['React components must return…',['A string only','JSX / React element','A class','HTML file'],1,'easy'],
['Which hook manages state?',['useEffect','useState','useRef only','useMemo only'],1,'easy'],
['Props are…',['Mutable by child','Read-only inputs from parent','Global variables','CSS classes'],1,'easy'],
['useEffect with [] runs…',['Every render','Once after first render','Never','Before render'],1,'moderate'],
['Why are keys needed in lists?',['Styling','Help React identify items between renders','SEO','Sorting'],1,'moderate'],
['Controlled input means value comes from…',['DOM only','React state','localStorage','CSS'],1,'moderate'],
['useMemo is for…',['Fetching','Memoizing expensive computed values','Routing','Refs to DOM'],1,'hard'],
['React.memo prevents re-render when…',['State changes','Props are shallowly equal','Parent unmounts','Context changes'],1,'hard'],
['Stale closure in useEffect is fixed by…',['Removing deps','Correct dependency array / functional updates','setTimeout','forceUpdate'],1,'hard']],
python:[
['Which creates a list?',['{}','[]','()','<>'],1,'easy'],
['print(type(3.5)) shows…',['int','float','str','list'],1,'easy'],
['Which keyword defines a function?',['func','def','fn','function'],1,'easy'],
['What is len("hello")?',['4','5','6','Error'],1,'moderate'],
['List comprehension [x*x for x in range(3)] gives…',['[0,1,4]','[1,4,9]','[0,1,2]','Error'],0,'moderate'],
['Mutable default argument danger is…',['Slower','Shared across calls','Syntax error','None'],1,'moderate'],
['GIL mainly limits…',['I/O','CPU-bound threads in CPython','Memory','Imports'],1,'hard'],
['__slots__ purpose…',['Faster attribute access / less memory, no __dict__','Encryption','Threading','Pickling'],0,'hard'],
['Generator vs list: generator is…',['Eager','Lazy, yields one by one','Always faster','Immutable list'],1,'hard']],
sql:[
['Which clause filters rows?',['ORDER BY','WHERE','GROUP BY','LIMIT'],1,'easy'],
['SELECT * means…',['First column','All columns','Count','Distinct'],1,'easy'],
['Primary key must be…',['Nullable','Unique and not null','Text','Indexed only'],1,'easy'],
['INNER JOIN returns…',['All left rows','Matching rows in both','All rows','Duplicates only'],1,'moderate'],
['GROUP BY is used with…',['Aggregate functions','DELETE','JOIN only','INDEX'],0,'moderate'],
['HAVING filters…',['Rows before grouping','Groups after aggregation','Columns','Tables'],1,'moderate'],
['Window function ROW_NUMBER() OVER (PARTITION BY x) …',['Deletes duplicates','Numbers rows within each group','Sorts table','Creates index'],1,'hard'],
['N+1 query problem means…',['1 big query','Many small queries instead of one join/eager load','No index','Deadlock'],1,'hard'],
['ACID I stands for…',['Index','Isolation','Integrity only','Import'],1,'hard']],
excel:[
['Formula starts with…',['#','=','@','%'],1,'easy'],
['SUM(A1:A5) does…',['Counts','Adds range','Averages','Max'],1,'easy'],
['Which locks a cell reference?',['A1','$A$1','A$ only text','!A1'],1,'easy'],
['VLOOKUP searches in…',['Last column','First column of range','Any column','Rows only'],1,'moderate'],
['COUNTIF counts cells that…',['Are empty','Meet a condition','Are numbers only','Are merged'],1,'moderate'],
['PivotTable is for…',['Charts only','Summarizing/grouping data','Macros','Printing'],1,'moderate'],
['XLOOKUP advantage over VLOOKUP…',['Faster typing','Can look left, exact match default, if_not_found','Only numbers','No range'],1,'hard'],
['Array formula / dynamic spill means…',['One formula fills multiple cells','Merged cells','Hidden rows','External link'],0,'hard'],
['INDEX+MATCH is preferred because…',['Shorter','Flexible column position, less breakage','No errors','Auto format'],1,'hard']],
java:[
['Java entry point is…',['start()','main(String[] args)','run()','init()'],1,'easy'],
['Which is not primitive?',['int','boolean','String','double'],2,'easy'],
['JVM stands for…',['Java Virtual Machine','Java Vendor Module','Joint VM','Java Visual Mode'],0,'easy'],
['String in Java is…',['Mutable','Immutable','Primitive','Array'],1,'moderate'],
['Interface methods are by default…',['private','public abstract (unless default/static)','final','protected'],1,'moderate'],
['ArrayList vs LinkedList: ArrayList better for…',['Insert middle','Random access','Queue','Stack only'],1,'moderate'],
['HashMap allows…',['No nulls','One null key, many null values','Sorted keys','Duplicates keys'],1,'hard'],
['volatile ensures…',['Atomic increment','Visibility of writes across threads','Locking','Serialization'],1,'hard'],
['Checked exceptions must be…',['Ignored','Caught or declared','Runtime only','Final'],1,'hard']],
'html/css':[
['HTML stands for…',['HyperText Markup Language','HighText Machine Language','Hyperlink Text Mode','Home Tool Language'],0,'easy'],
['Which tag creates a link?',['<link> only','<a>','<href>','<url>'],1,'easy'],
['CSS property for text color is…',['font-color','color','text-style','fg'],1,'easy'],
['Flexbox main axis default is…',['Column','Row','Grid','None'],1,'moderate'],
['Box model order inside-out…',['Margin,border,padding,content','Content,padding,border,margin','Padding,content,margin,border','Border,content,padding,margin'],1,'moderate'],
['position:absolute positions relative to…',['Viewport always','Nearest positioned ancestor','Parent always','Body always'],1,'moderate'],
['Specificity highest among…',['Element','Class','ID','Universal'],2,'hard'],
['CSS Grid fr unit means…',['Pixels','Fraction of available space','Font size','Frame'],1,'hard'],
['Semantic HTML helps…',['Only styling','Accessibility & SEO','Speed only','Animation'],1,'hard']],
node:[
['Node.js runs JavaScript on…',['Browser only','Server via V8','Database','CSS'],1,'easy'],
['npm is…',['Node package manager','A database','Browser','Compiler'],0,'easy'],
['require / import loads…',['Modules','Images','CSS only','HTML'],0,'easy'],
['Express middleware signature is…',['(req,res,next)','(data)','(err) only','(app)'],0,'moderate'],
['Node is best described as…',['Multi-threaded blocking','Single-threaded event loop, non-blocking I/O','Only synchronous','A framework'],1,'moderate'],
['process.env reads…',['Files','Environment variables','Cookies','Headers'],1,'moderate'],
['Streams help by…',['Loading all memory','Processing data in chunks','Blocking','Caching HTML'],1,'hard'],
['Cluster module does…',['DB sharding','Forks workers to use multiple cores','CSS bundling','Auth'],1,'hard'],
['Unhandled promise rejection should be…',['Ignored','Handled / logged, may crash process','Retried forever','Converted to callback'],1,'hard']],
'data analysis':[
['Mean is…',['Middle value','Average','Most frequent','Range'],1,'easy'],
['Median is…',['Average','Middle value when sorted','Max','Sum'],1,'easy'],
['CSV is…',['Image','Comma-separated values text','Database server','Chart'],1,'easy'],
['Outliers most affect…',['Median','Mean','Mode always','Count'],1,'moderate'],
['Correlation ≠ …',['Relationship','Causation','Trend','Variance'],1,'moderate'],
['Missing values should be…',['Ignored always','Investigated, then drop/impute with reason','Set to 999','Hidden'],1,'moderate'],
['P-value < 0.05 commonly means…',['Proof true','Statistically significant at 5% level','Effect large','No bias'],1,'hard'],
['Train/test split prevents…',['Underfitting only','Overfitting / leakage in evaluation','Missing data','Slow code'],1,'hard'],
['Simpson paradox is…',['Trend reverses within groups','Outlier','Skew','Normal distribution'],0,'hard']],
marketing:[
['SEO means…',['Search Engine Optimization','Social Email Outreach','Sales Engine Online','Search Email Order'],0,'easy'],
['CTA stands for…',['Call To Action','Click Tracking App','Customer Target Area','Content Type A'],0,'easy'],
['Target audience is…',['Everyone','Specific group you aim to reach','Competitors','Employees'],1,'easy'],
['Conversion rate = …',['Visitors / sales','Conversions / visitors ×100','Clicks / impressions only','Revenue / cost'],1,'moderate'],
['A/B testing compares…',['Two variants to see which performs better','Two budgets','Two logos only','Ads vs SEO'],0,'moderate'],
['Funnel stages typically…',['Awareness→Interest→Decision→Action','Action first','Only purchase','Retention only'],0,'moderate'],
['CAC vs LTV: healthy when…',['CAC > LTV','LTV > CAC','Equal always','No relation'],1,'hard'],
['Attribution problem is…',['Crediting which touchpoint caused conversion','Writing ads','Design','Budget'],0,'hard'],
['Retargeting shows ads to…',['Cold users only','People who visited/interacted before','Competitors','Bots'],1,'hard']],
communication:[
['Active listening means…',['Interrupting','Fully focusing, paraphrasing, asking questions','Multitasking','Agreeing always'],1,'easy'],
['Clear email subject should be…',['Vague','Specific and concise','All caps','Empty'],1,'easy'],
['Body language includes…',['Only words','Posture, eye contact, gestures','Email','Grammar'],1,'easy'],
['STAR method is for…',['Emails','Structuring behavioral answers: Situation Task Action Result','Presentations only','Negotiation'],1,'moderate'],
['Constructive feedback is…',['Personal attack','Specific, timely, actionable','Vague praise','Public shaming'],1,'moderate'],
['In conflict, first step is…',['Win argument','Understand other side / listen','Escalate','Ignore'],1,'moderate'],
['Executive summary should lead with…',['Background detail','Key conclusion / ask first','Jokes','Data dump'],1,'hard'],
['Audience analysis helps choose…',['Font only','Tone, detail level, examples','Room','Time'],1,'hard'],
['Precise communication avoids…',['Examples','Ambiguity / undefined terms','Structure','Questions'],1,'hard']],
};
function normalize(s){return String(s||'').toLowerCase().trim();}
function bankFor(skill){
  const n=normalize(skill);
  const aliases={js:'javascript',reactjs:'react','react.js':'react',py:'python',postgres:'sql',mysql:'sql','html':'html/css','css':'html/css','node.js':'node',nodejs:'node',express:'node','data analytics':'data analysis',analytics:'data analysis','digital marketing':'marketing'};
  const key=B[n]?n:aliases[n];
  if(key&&B[key]) return {generic:false,questions:B[key].map((q,i)=>({id:`${key}-${i}`,question:q[0],options:q[1],answer:q[2],difficulty:q[3]}))};
  const name=skill||'this skill';
  const templates=[
   [`Which best describes a core principle of ${name}?`,['Following established best practices for '+name,'Guessing without checking','Copying without understanding','Avoiding documentation'],0,'easy'],
   [`When learning ${name}, a good first step is…`,['Skip basics','Understand fundamentals and practice small examples','Only watch videos','Memorize everything'],1,'easy'],
   [`A common mistake in ${name} work is…`,['Testing your work','Not validating inputs/results','Reading docs','Asking questions'],1,'easy'],
   [`How do you debug a problem in ${name}?`,['Change everything at once','Isolate, reproduce, check logs/docs, fix one thing','Restart randomly','Ignore errors'],1,'moderate'],
   [`Good ${name} work is usually…`,['Undocumented','Tested, documented and maintainable','As complex as possible','Unreviewed'],1,'moderate'],
   [`Before delivering ${name} work you should…`,['Skip review','Verify against requirements and test edge cases','Hide issues','Rush'],1,'moderate'],
   [`Trade-offs in ${name} decisions should be based on…`,['Hype','Requirements, constraints, cost and risk','Personal preference only','First result'],1,'hard'],
   [`Scaling ${name} work requires thinking about…`,['Only today','Performance, maintainability, security and failure cases','Shortcuts','No monitoring'],1,'hard'],
   [`Expert ${name} practitioners typically…`,['Never review','Measure, review, mentor and improve process','Avoid feedback','Work alone always'],1,'hard']];
  return {generic:true,questions:templates.map((q,i)=>({id:`generic-${n}-${i}`,question:q[0],options:q[1],answer:q[2],difficulty:q[3]}))};
}
module.exports={bankFor};
