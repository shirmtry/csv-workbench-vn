# CSV Workbench VN

**Website:** https://shirmtry.github.io/csv-workbench-vn/

Ứng dụng khám phá và làm sạch CSV tiếng Việt, xây trên mã nguồn PapaParse được clone trong repository này. Giao diện và các thao tác dữ liệu ở `studio/`; parser gốc, lịch sử Git và giấy phép MIT được giữ nguyên.

## Có thể làm gì?

- Mở hoặc kéo thả CSV/TSV, dán dữ liệu; tự nhận dấu phân cách và BOM UTF-8/UTF-16, hỗ trợ Windows-1258.
- Bảng phân trang, sắp xếp, tìm không dấu tiếng Việt; phân tích số, giá trị duy nhất, ô trống và tần suất theo cột.
- Cắt khoảng trắng, loại dòng rỗng/trùng; khôi phục dữ liệu gốc trong bộ nhớ.
- Xuất mọi dòng sau lọc/sắp xếp thành CSV hoặc JSON, giữ số 0 đầu mã đơn và số điện thoại.
- CSV có tùy chọn BOM cho Excel và tùy chọn bảo vệ ô có thể bị hiểu là công thức.
- Tên cột trống/trùng được xử lý để JSON không mất dữ liệu; ô chứa HTML chỉ hiển thị như văn bản.

Mỗi bảng tối đa 10 MB, 25.000 dòng, 100 cột và 500.000 ô. Dữ liệu chỉ nằm trong bộ nhớ của tab, không được tải lên máy chủ hoặc lưu lại sau khi đóng trang. Hãy tải file kết quả để giữ công việc. Dữ liệu mẫu là dữ liệu giả lập.

## Chạy và kiểm thử ứng dụng

Yêu cầu Node.js 24 trở lên.

```sh
cd studio
npm ci
npm test
npm run build
npm start
# http://127.0.0.1:4314
npm run test:e2e
```

Nếu chưa có trình duyệt cho kiểm thử: `npx playwright install chromium`. Bộ kiểm tra ứng dụng gồm 9 unit tests và 5 kịch bản trình duyệt; GitHub Actions kiểm tra trước khi deploy Pages. Build dùng trực tiếp `papaparse.js` ở repository, không tải parser từ CDN.

## Nguồn và giấy phép

Nguồn: [mholt/PapaParse](https://github.com/mholt/PapaParse), commit `c2a4dc1d00b894c362dc4687db11f28a6253df93`, Copyright (c) 2015 Matthew Holt, MIT. Giữ giấy phép nguyên văn ở [LICENSE](LICENSE), README gốc ở [UPSTREAM.md](UPSTREAM.md). Giao diện Workbench và toàn bộ thay đổi cũng được phát hành theo MIT.

## Thư viện PapaParse gốc

Papa Parse is the fastest in-browser CSV (or delimited text) parser for JavaScript. It is reliable and correct according to [RFC 4180](https://tools.ietf.org/html/rfc4180), and it comes with these features:

- Easy to use
- Parse CSV files directly (local or over the network)
- Fast mode
- Stream large files (even via HTTP)
- Reverse parsing (converts JSON to CSV)
- Auto-detect delimiter
- Worker threads to keep your web page reactive
- Header row support
- Pause, resume, abort
- Can convert numbers and booleans to their types
- One of the only parsers that correctly handles line-breaks and quotations

Papa Parse has **no dependencies**.

Install
-------

papaparse is available on [npm](https://www.npmjs.com/package/papaparse). It
can be installed with the following command:
```shell
npm install papaparse
```

If you don't want to use npm, [papaparse.min.js](https://unpkg.com/papaparse@latest/papaparse.min.js) can be downloaded to your project source.

Usage
-----
```js
import Papa from 'papaparse';

Papa.parse(file, config);

const csv = Papa.unparse(data[, config]);
```

Homepage & Demo
----------------

- [Homepage](https://www.papaparse.com)
- [Demo](https://www.papaparse.com/demo)

To learn how to use Papa Parse:

- [Documentation](https://www.papaparse.com/docs)

The website is hosted on [Github Pages](https://pages.github.com/). Its content is also included in the docs folder of this repository. If you want to contribute on it just clone the master of this repository and open a pull request.


Papa Parse for Node
--------------------

Papa Parse can parse a [Readable Stream](https://nodejs.org/api/stream.html#stream_readable_streams) instead of a [File](https://www.w3.org/TR/FileAPI/) when used in Node.js environments (in addition to plain strings). In this mode, `encoding` must, if specified, be a Node-supported character encoding. The `Papa.LocalChunkSize`, `Papa.RemoteChunkSize` , `download`, `withCredentials` and `worker` config options are unavailable.

Papa Parse can also parse in a node streaming style which makes `.pipe` available.  Simply pipe the [Readable Stream](https://nodejs.org/api/stream.html#stream_readable_streams) to the stream returned from `Papa.parse(Papa.NODE_STREAM_INPUT, options)`.  The `Papa.LocalChunkSize`, `Papa.RemoteChunkSize` , `download`, `withCredentials`, `worker`, `step`, and `complete` config options are unavailable.  To register a callback with the stream to process data, use the `data` event like so: `stream.on('data', callback)` and to signal the end of stream, use the 'end' event like so: `stream.on('end', callback)`.

Get Started
-----------

For usage instructions, see the [homepage](https://www.papaparse.com) and, for more detail, the [documentation](https://www.papaparse.com/docs).

Tests
-----

Papa Parse is under test. Download this repository, run `npm install`, then `npm test` to run the tests.

Contributing
------------

To discuss a new feature open an issue. To fix a bug, submit a pull request to be credited with the [contributors](https://github.com/mholt/PapaParse/graphs/contributors)! Remember, a pull request, *with test*, is best.

If you contribute a patch, ensure the tests suite is running correctly. We run continuous integration on each pull request and will not accept a patch that breaks the tests.
